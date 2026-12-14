import express from 'express';
import { config } from './config.js';
import {
  hashPassword,
  randomId,
  sha256,
  signSessionToken,
  verifyPassword
} from './security/crypto.js';
import {
  clearSessionCookie,
  createAuthGuard,
  createRateLimiter,
  securityHeaders,
  setSessionCookie,
  strictCors
} from './security/middleware.js';
import {
  cleanText,
  directRoomSchema,
  loginSchema,
  messageSchema,
  onboardingSchema,
  profileUpdateSchema,
  reportSchema,
  settingsUpdateSchema,
  signupSchema,
  todayPostSchema,
  translateSchema,
  wingmanSchema
} from './security/validators.js';
import { analyzeMessageSafety } from './security/pii.js';
import {
  detectLanguage,
  generateWingmanReply,
  getAiDiagnostics,
  getAiMode,
  getBlindHostState,
  inferUserNativeLang,
  LANG_META,
  languageLabelToCode,
  scoreCompatibility,
  synthesizeOnboarding,
  translateWithNuance
} from './ai/engine.js';

function formatKoTime(iso) {
  try {
    return new Date(iso).toLocaleTimeString('ko-KR', {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'Asia/Seoul'
    });
  } catch {
    return '지금';
  }
}

export function createExpressApp(repo, { getWsHub } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(securityHeaders);
  app.use(strictCors);
  app.use(express.json({ limit: '32kb' }));

  const generalLimiter = createRateLimiter({ windowMs: 60_000, max: 300, keyPrefix: 'gen' });
  const authLimiter = createRateLimiter({ windowMs: 60_000, max: 30, keyPrefix: 'auth' });
  const aiLimiter = createRateLimiter({ windowMs: 60_000, max: 60, keyPrefix: 'ai' });
  const msgLimiter = createRateLimiter({ windowMs: 60_000, max: 90, keyPrefix: 'msg' });

  app.use('/api', generalLimiter);

  const requireAuth = createAuthGuard(repo);

  async function issueSession(res, user, { setCookie = true } = {}) {
    const exp = Date.now() + config.sessionTtlMs;
    const token = signSessionToken({ uid: user.id, sid: randomId('j-'), exp });
    await repo.createSession({
      userId: user.id,
      tokenHash: sha256(token),
      expiresAt: new Date(exp).toISOString()
    });
    if (setCookie) setSessionCookie(res, token);
    return token;
  }

  function validate(schema, req, res) {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || '입력값이 올바르지 않습니다.',
        code: 'VALIDATION_ERROR'
      });
      return null;
    }
    return parsed.data;
  }

  // Health & Engine Status
  app.get('/api/health', (req, res) => {
    res.json({
      ok: true,
      brand: 'talktalk.so',
      short: 'tt.so',
      dbEngine: repo.engineType,
      aiMode: getAiMode(),
      aiStatus: getAiDiagnostics(),
      security: {
        scryptAuth: true,
        httpOnlyCookie: true,
        serverBlindMasking: true,
        trustShield: true,
        piiRedaction: true
      }
    });
  });

  // ============================================================
  // Auth Routes
  // ============================================================
  app.post('/api/auth/signup', authLimiter, async (req, res, next) => {
    try {
      const data = validate(signupSchema, req, res);
      if (!data) return;
      const existing = await repo.findUserByHandle(data.handle);
      if (existing) {
        res.status(409).json({ error: '이미 사용 중인 아이디입니다.', code: 'HANDLE_TAKEN' });
        return;
      }
      const user = await repo.createUser({
        handle: data.handle,
        passwordHash: hashPassword(data.password),
        name: cleanText(data.name || data.handle, 16),
        gender: data.gender || 'male',
        age: data.age || 27,
        region: cleanText(data.region || '서울특별시 성동구', 40),
        bio: cleanText(data.bio || 'talktalk.so 라운지에서 새로운 인연을 기다려요.', 300),
        mood: cleanText(data.mood || '차분한 심야 톤', 40)
      });
      const token = await issueSession(res, user);
      await repo.logAudit({ userId: user.id, eventType: 'auth_signup', severity: 'info' });
      const [settings, likes, blocked] = await Promise.all([
        repo.getSettings(user.id),
        repo.listLikeIds(user.id),
        repo.listBlockedIds(user.id)
      ]);
      res.status(201).json({ user, settings, likes, blocked, token });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/login', authLimiter, async (req, res, next) => {
    try {
      const data = validate(loginSchema, req, res);
      if (!data) return;
      const found = await repo.findUserByHandle(data.handle);
      // Constant-path generic error prevents account enumeration
      if (!found || !verifyPassword(data.password, found.passwordHash)) {
        await repo.logAudit({
          eventType: 'auth_login_failed',
          severity: 'warn',
          meta: { handlePrefix: data.handle.slice(0, 3) }
        });
        res.status(401).json({
          error: '아이디 또는 비밀번호가 올바르지 않습니다.',
          code: 'INVALID_CREDENTIALS'
        });
        return;
      }
      const { passwordHash: _omit, ...user } = found;
      const token = await issueSession(res, user);
      await repo.logAudit({ userId: user.id, eventType: 'auth_login_ok', severity: 'info' });
      const [settings, likes, blocked] = await Promise.all([
        repo.getSettings(user.id),
        repo.listLikeIds(user.id),
        repo.listBlockedIds(user.id)
      ]);
      res.json({ user, settings, likes, blocked, token });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/demo', authLimiter, async (req, res, next) => {
    try {
      const persona = req.body?.persona === 'female' ? 'female' : 'male';
      const tabScoped = Boolean(req.body?.tabScoped);
      const handle = persona === 'female' ? 'talktalk_her' : 'talktalk_so';
      const found = await repo.findUserByHandle(handle);
      if (!found) {
        res.status(500).json({ error: '체험 계정을 초기화할 수 없습니다.' });
        return;
      }
      const { passwordHash: _omit, ...user } = found;
      const token = await issueSession(res, user, { setCookie: !tabScoped });
      const [settings, likes, blocked] = await Promise.all([
        repo.getSettings(user.id),
        repo.listLikeIds(user.id),
        repo.listBlockedIds(user.id)
      ]);
      res.json({ user, settings, likes, blocked, token, mutualRoomId: 'r-mutual-demo' });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/logout', requireAuth, async (req, res, next) => {
    try {
      await repo.revokeSessionByTokenHash(sha256(req.sessionToken));
      clearSessionCookie(res);
      await repo.logAudit({ userId: req.user.id, eventType: 'auth_logout', severity: 'info' });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/auth/me', requireAuth, async (req, res, next) => {
    try {
      const [settings, likes, blocked] = await Promise.all([
        repo.getSettings(req.user.id),
        repo.listLikeIds(req.user.id),
        repo.listBlockedIds(req.user.id)
      ]);
      res.json({ user: req.user, settings, likes, blocked });
    } catch (err) {
      next(err);
    }
  });

  // ============================================================
  // Profile & Settings
  // ============================================================
  app.patch('/api/profile', requireAuth, async (req, res, next) => {
    try {
      const data = validate(profileUpdateSchema, req, res);
      if (!data) return;
      const user = await repo.updateUserProfile(req.user.id, {
        name: cleanText(data.name, 16),
        age: data.age,
        region: cleanText(data.region, 40),
        bio: cleanText(data.bio, 300),
        mood: data.mood ? cleanText(data.mood, 40) : undefined
      });
      res.json({ user });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/settings', requireAuth, async (req, res, next) => {
    try {
      const data = validate(settingsUpdateSchema, req, res);
      if (!data) return;
      const settings = await repo.updateSettings(req.user.id, data);
      res.json({ settings });
    } catch (err) {
      next(err);
    }
  });

  // ============================================================
  // Discovery, Profiles & Today Journal
  // ============================================================
  app.get('/api/discovery', requireAuth, async (req, res, next) => {
    try {
      const candidates = await repo.listDiscoveryUsers(req.user.id);
      const enriched = candidates.map((c) => ({
        ...c,
        ...scoreCompatibility(req.user, c)
      }));
      res.json({ people: enriched });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/profiles/:id', requireAuth, async (req, res, next) => {
    try {
      const targetId = req.params.id;
      if (await repo.isBlockedEitherWay(req.user.id, targetId)) {
        res.status(403).json({ error: '열람할 수 없는 프로필입니다.', code: 'BLOCKED' });
        return;
      }
      const target = await repo.findUserById(targetId);
      if (!target) {
        res.status(404).json({ error: '회원을 찾을 수 없습니다.', code: 'NOT_FOUND' });
        return;
      }
      res.json({ profile: { ...target, ...scoreCompatibility(req.user, target) } });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/today', requireAuth, async (req, res, next) => {
    try {
      const posts = await repo.listTodayPosts(req.user.id);
      res.json({ posts });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/today', requireAuth, msgLimiter, async (req, res, next) => {
    try {
      const data = validate(todayPostSchema, req, res);
      if (!data) return;
      const post = await repo.createTodayPost(req.user.id, cleanText(data.body, 300));
      res.status(201).json({ post });
    } catch (err) {
      next(err);
    }
  });

  // ============================================================
  // Social Actions: Likes, Blocks, Reports
  // ============================================================
  app.post('/api/likes/:targetId', requireAuth, async (req, res, next) => {
    try {
      const targetId = req.params.targetId;
      const target = await repo.findUserById(targetId);
      if (!target) {
        res.status(404).json({ error: '회원을 찾을 수 없습니다.' });
        return;
      }
      const liked = await repo.toggleLike(req.user.id, targetId);
      const likes = await repo.listLikeIds(req.user.id);
      res.json({ liked, likes });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/blocks', requireAuth, async (req, res, next) => {
    try {
      const ids = await repo.listBlockedIds(req.user.id);
      const users = (await Promise.all(ids.map((id) => repo.findUserById(id)))).filter(Boolean);
      res.json({ blocked: ids, users });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/blocks/:targetId', requireAuth, async (req, res, next) => {
    try {
      const targetId = req.params.targetId;
      if (targetId === req.user.id) {
        res.status(400).json({ error: '본인을 차단할 수 없습니다.' });
        return;
      }
      await repo.blockUser(req.user.id, targetId);
      await repo.logAudit({
        userId: req.user.id,
        eventType: 'user_blocked',
        severity: 'info',
        meta: { targetId }
      });
      const blocked = await repo.listBlockedIds(req.user.id);
      res.json({ blocked });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/blocks/:targetId', requireAuth, async (req, res, next) => {
    try {
      await repo.unblockUser(req.user.id, req.params.targetId);
      const blocked = await repo.listBlockedIds(req.user.id);
      res.json({ blocked });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/reports', requireAuth, async (req, res, next) => {
    try {
      const data = validate(reportSchema, req, res);
      if (!data) return;
      const reportId = await repo.createReport({
        reporterId: req.user.id,
        targetId: data.targetId,
        reason: data.reason
      });
      if (data.alsoBlock) {
        await repo.blockUser(req.user.id, data.targetId);
      }
      await repo.logAudit({
        userId: req.user.id,
        eventType: 'user_reported',
        severity: 'warn',
        meta: { targetId: data.targetId, reason: data.reason, alsoBlock: Boolean(data.alsoBlock) }
      });
      const blocked = await repo.listBlockedIds(req.user.id);
      res.status(201).json({ reportId, blocked });
    } catch (err) {
      next(err);
    }
  });

  // ============================================================
  // Chat Rooms & Server-Enforced Blind Chat Blur-to-Clear
  // ============================================================
  async function buildRoomSummary(r, viewerId) {
    if (r.type === 'blind') {
      const blindState = getBlindHostState(r.hostStep, r.myMessageCount);
      const mystery = r.mysteryUserId ? await repo.findUserById(r.mysteryUserId) : null;
      return {
        id: r.id,
        type: 'blind',
        unread: r.unread,
        unreadCount: r.unreadCount,
        pinned: r.pinned,
        blind: {
          ...blindState,
          // SERVER-ENFORCED MASKING: Never expose real identity before 100% clarity
          previewImage: mystery ? `/media/profile-${mystery.image || 5}.jpg` : '/media/profile-5.jpg',
          revealedPartner:
            blindState.unlocked && mystery
              ? { id: mystery.id, name: mystery.name, age: mystery.age, region: mystery.region, image: mystery.image }
              : null
        },
        partner:
          blindState.unlocked && mystery
            ? { id: mystery.id, name: mystery.name, age: mystery.age, region: mystery.region, image: mystery.image, online: mystery.online, activeText: mystery.activeText }
            : { id: null, name: '익명의 상대', age: null, region: '블라인드챗', image: null, online: true, activeText: '연결됨' },
        lastMessage: r.lastMessage
          ? { ...r.lastMessage, time: formatKoTime(r.lastMessage.createdAt) }
          : null
      };
    }

    const other = r.otherId ? await repo.findUserById(r.otherId) : null;
    return {
      id: r.id,
      type: 'direct',
      unread: r.unread,
      unreadCount: r.unreadCount,
      pinned: r.pinned,
      partner: other
        ? {
            id: other.id,
            name: other.name,
            age: other.age,
            region: other.region,
            bio: other.bio,
            image: other.image,
            online: other.online,
            activeText: other.activeText,
            ...scoreCompatibility(await repo.findUserById(viewerId), other)
          }
        : null,
      lastMessage: r.lastMessage
        ? { ...r.lastMessage, time: formatKoTime(r.lastMessage.createdAt) }
        : null
    };
  }

  app.get('/api/rooms', requireAuth, async (req, res, next) => {
    try {
      const rawRooms = await repo.listRoomsForUser(req.user.id);
      const rooms = await Promise.all(rawRooms.map((r) => buildRoomSummary(r, req.user.id)));
      res.json({ rooms });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/rooms/direct', requireAuth, async (req, res, next) => {
    try {
      const data = validate(directRoomSchema, req, res);
      if (!data) return;
      if (data.targetId === req.user.id) {
        res.status(400).json({ error: '본인과 대화방을 만들 수 없습니다.' });
        return;
      }
      const target = await repo.findUserById(data.targetId);
      if (!target) {
        res.status(404).json({ error: '상대 회원을 찾을 수 없습니다.' });
        return;
      }
      if (await repo.isBlockedEitherWay(req.user.id, target.id)) {
        res.status(403).json({ error: '차단된 사용자와는 대화를 시작할 수 없습니다.', code: 'BLOCKED' });
        return;
      }
      const roomId = await repo.getOrCreateDirectRoom(req.user.id, target.id);
      res.json({ roomId });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/blind/match', requireAuth, async (req, res, next) => {
    try {
      const roomId = await repo.getOrCreateBlindRoom(req.user.id);
      res.json({ roomId });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/rooms/:roomId/messages', requireAuth, async (req, res, next) => {
    try {
      const room = await repo.getRoomForMember(req.params.roomId, req.user.id);
      if (!room) {
        await repo.logAudit({
          userId: req.user.id,
          eventType: 'idor_room_access_denied',
          severity: 'warn',
          meta: { roomId: req.params.roomId }
        });
        res.status(403).json({ error: '접근 권한이 없는 대화방입니다.', code: 'FORBIDDEN' });
        return;
      }
      const otherId = room.memberIds.find((id) => id !== req.user.id);
      if (otherId && (await repo.isBlockedEitherWay(req.user.id, otherId))) {
        res.status(403).json({ error: '차단된 대화방입니다.', code: 'BLOCKED' });
        return;
      }

      await repo.markRoomRead(room.id, req.user.id);
      const rawMessages = await repo.listMessages(room.id);
      const myMsgCount = rawMessages.filter((m) => m.senderId === req.user.id).length;

      const summary = await buildRoomSummary(
        { ...room, otherId, unread: false, unreadCount: 0, myMessageCount: myMsgCount, lastMessage: null },
        req.user.id
      );

      const mySettings = await repo.getSettings(req.user.id);
      const viewerLang = languageLabelToCode(mySettings.language);
      const partnerObj = otherId && room.type !== 'blind' ? await repo.findUserById(otherId) : null;
      const partnerSettings =
        otherId && partnerObj && !partnerObj.isPersona ? await repo.getSettings(otherId) : null;
      const partnerLang = partnerSettings?.language
        ? languageLabelToCode(partnerSettings.language)
        : partnerObj
        ? inferUserNativeLang(partnerObj)
        : 'ko';
      const isCrossBorder = partnerLang !== viewerLang;
      const autoTranslateActive =
        mySettings.translate || (mySettings.translation !== '끄기' && isCrossBorder);

      const messages = await Promise.all(
        rawMessages.map(async (m) => {
          const mine = m.senderId === req.user.id;
          const msgLang = detectLanguage(m.text);
          let autoTranslation = null;
          if (autoTranslateActive || msgLang !== viewerLang) {
            const targetLang = mine ? partnerLang : viewerLang;
            if (targetLang !== msgLang || mySettings.translate) {
              autoTranslation = await translateWithNuance({
                text: m.text,
                partner: partnerObj,
                sourceLang: msgLang,
                targetLang
              });
            }
          }
          return {
            id: m.id,
            text: m.text,
            mine,
            time: formatKoTime(m.createdAt),
            createdAt: m.createdAt,
            risk: m.risk,
            lang: msgLang,
            translation: autoTranslation
          };
        })
      );

      res.json({
        room: {
          ...summary,
          translationContext: {
            viewerLang,
            partnerLang,
            viewerLabel: LANG_META[viewerLang]?.label || '한국어',
            partnerLabel: LANG_META[partnerLang]?.label || '한국어',
            isCrossBorder,
            autoTranslateActive
          }
        },
        messages
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/rooms/:roomId/messages', requireAuth, msgLimiter, async (req, res, next) => {
    try {
      const data = validate(messageSchema, req, res);
      if (!data) return;
      const room = await repo.getRoomForMember(req.params.roomId, req.user.id);
      if (!room) {
        await repo.logAudit({
          userId: req.user.id,
          eventType: 'idor_room_post_denied',
          severity: 'warn',
          meta: { roomId: req.params.roomId }
        });
        res.status(403).json({ error: '접근 권한이 없는 대화방입니다.', code: 'FORBIDDEN' });
        return;
      }

      const otherId = room.memberIds.find((id) => id !== req.user.id);
      if (otherId && (await repo.isBlockedEitherWay(req.user.id, otherId))) {
        res.status(403).json({ error: '차단된 사용자에게는 메시지를 보낼 수 없습니다.', code: 'BLOCKED' });
        return;
      }

      const text = cleanText(data.text, 2000);
      const safety = analyzeMessageSafety(text);
      if (safety.flagged) {
        await repo.logAudit({
          userId: req.user.id,
          eventType: 'trust_shield_flagged',
          severity: safety.severity,
          meta: { roomId: room.id, category: safety.category }
        });
      }

      const saved = await repo.addMessage({
        roomId: room.id,
        senderId: req.user.id,
        text,
        risk: safety
      });

      let blind = null;
      if (room.type === 'blind') {
        if (data.isHostAnswer) await repo.advanceBlindHostStep(room.id);
        const myMsgCount = await repo.countUserMessagesInRoom(room.id, req.user.id);
        const freshRoom = await repo.getRoomForMember(room.id, req.user.id);
        const state = getBlindHostState(freshRoom.hostStep, myMsgCount);
        const mystery = freshRoom.mysteryUserId ? await repo.findUserById(freshRoom.mysteryUserId) : null;
        blind = {
          ...state,
          previewImage: mystery ? `/media/profile-${mystery.image || 5}.jpg` : '/media/profile-5.jpg',
          revealedPartner:
            state.unlocked && mystery
              ? { id: mystery.id, name: mystery.name, age: mystery.age, region: mystery.region, image: mystery.image }
              : null
        };
      }

      const mySettings = await repo.getSettings(req.user.id);
      const viewerLang = languageLabelToCode(mySettings.language);
      const partnerObj = otherId && room.type !== 'blind' ? await repo.findUserById(otherId) : null;
      const partnerSettings =
        otherId && partnerObj && !partnerObj.isPersona ? await repo.getSettings(otherId) : null;
      const partnerLang = partnerSettings?.language
        ? languageLabelToCode(partnerSettings.language)
        : partnerObj
        ? inferUserNativeLang(partnerObj)
        : 'ko';
      const isCrossBorder = partnerLang !== viewerLang;
      const msgLang = detectLanguage(saved.text);
      let translation = null;
      if (mySettings.translate || (mySettings.translation !== '끄기' && isCrossBorder) || partnerLang !== msgLang) {
        translation = await translateWithNuance({
          text: saved.text,
          partner: partnerObj,
          sourceLang: msgLang,
          targetLang: partnerLang !== msgLang ? partnerLang : viewerLang
        });
      }

      const formatted = {
        id: saved.id,
        text: saved.text,
        mine: true,
        time: formatKoTime(saved.createdAt),
        createdAt: saved.createdAt,
        risk: saved.risk,
        lang: msgLang,
        translation
      };

      const hub = getWsHub?.();
      if (hub) {
        hub.emitToUsers(room.memberIds, {
          type: 'message:new',
          roomId: room.id,
          message: saved,
          blind,
          trustAlert: safety.flagged
            ? { category: safety.category, severity: safety.severity, keyword: safety.keyword }
            : null
        });
      }

      res.status(201).json({
        message: formatted,
        blind,
        trustAlert: safety.flagged
          ? { category: safety.category, severity: safety.severity, keyword: safety.keyword }
          : null
      });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/rooms/:roomId/messages', requireAuth, async (req, res, next) => {
    try {
      const room = await repo.getRoomForMember(req.params.roomId, req.user.id);
      if (!room) {
        res.status(403).json({ error: '접근 권한이 없는 대화방입니다.' });
        return;
      }
      await repo.clearRoomMessages(room.id);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/rooms/:roomId/pin', requireAuth, async (req, res, next) => {
    try {
      const room = await repo.getRoomForMember(req.params.roomId, req.user.id);
      if (!room) {
        res.status(403).json({ error: '접근 권한이 없는 대화방입니다.' });
        return;
      }
      await repo.setRoomPinned(room.id, req.user.id, Boolean(req.body?.pinned));
      res.json({ pinned: Boolean(req.body?.pinned) });
    } catch (err) {
      next(err);
    }
  });

  // ============================================================
  // AI Concierge Endpoints
  // ============================================================
  app.post('/api/ai/wingman', requireAuth, aiLimiter, async (req, res, next) => {
    try {
      const data = validate(wingmanSchema, req, res);
      if (!data) return;
      const room = await repo.getRoomForMember(data.roomId, req.user.id);
      if (!room) {
        res.status(403).json({ error: '접근 권한이 없는 대화방입니다.' });
        return;
      }
      const otherId = room.memberIds.find((id) => id !== req.user.id);
      const partner = otherId && room.type !== 'blind' ? await repo.findUserById(otherId) : null;
      const messages = await repo.listMessages(room.id);
      const result = await generateWingmanReply({
        me: req.user,
        partner,
        messages,
        tone: data.tone,
        isBlind: room.type === 'blind'
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/ai/translate', requireAuth, aiLimiter, async (req, res, next) => {
    try {
      const data = validate(translateSchema, req, res);
      if (!data) return;
      const partner = data.partnerId ? await repo.findUserById(data.partnerId) : null;
      const mySettings = await repo.getSettings(req.user.id);
      const result = await translateWithNuance({
        text: data.text,
        partner,
        sourceLang: data.sourceLang || 'auto',
        targetLang: data.targetLang || languageLabelToCode(mySettings.language)
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/ai/onboarding', requireAuth, aiLimiter, async (req, res, next) => {
    try {
      const data = validate(onboardingSchema, req, res);
      if (!data) return;
      const synthesized = synthesizeOnboarding(data);
      let user = req.user;
      if (data.applyToProfile) {
        user = await repo.updateUserProfile(req.user.id, {
          name: cleanText(synthesized.name, 16),
          age: req.user.age || 28,
          region: cleanText(synthesized.region, 40),
          bio: cleanText(synthesized.bio, 300),
          mood: synthesized.mood
        });
      }
      const candidates = await repo.listDiscoveryUsers(req.user.id);
      const topMatches = candidates
        .map((c) => ({ ...c, ...scoreCompatibility(user, c) }))
        .sort((a, b) => b.matchScore - a.matchScore)
        .slice(0, 3);
      res.json({ synthesized, user, topMatches });
    } catch (err) {
      next(err);
    }
  });

  // Safe error handler (never leaks stack traces)
  app.use((err, req, res, _next) => {
    if (!config.isProd) {
      console.error('[tt.so engine error]', err.message);
    }
    res.status(500).json({ error: '서버 처리 중 오류가 발생했습니다.', code: 'INTERNAL_ERROR' });
  });

  return app;
}
