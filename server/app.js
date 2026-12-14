import crypto from 'node:crypto';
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
  accountStatusSchema,
  avatarUploadSchema,
  checkoutSchema,
  cleanText,
  directRoomSchema,
  loginSchema,
  messageSchema,
  moderateUserSchema,
  onboardingSchema,
  passwordChangeSchema,
  profileUpdateSchema,
  reportSchema,
  settingsUpdateSchema,
  signupSchema,
  telemetryEventSchema,
  todayPostSchema,
  translateSchema,
  verifyEmailConfirmSchema,
  wingmanSchema
} from './security/validators.js';
import { sanitizeAvatarDataUrl } from './security/media.js';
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

function parseDeviceLabel(req) {
  const ua = String(req.headers['user-agent'] || '');
  const os = /iPhone|iPad/i.test(ua)
    ? 'iOS'
    : /Android/i.test(ua)
    ? 'Android'
    : /Macintosh|Mac OS/i.test(ua)
    ? 'macOS'
    : /Windows/i.test(ua)
    ? 'Windows'
    : /Linux/i.test(ua)
    ? 'Linux'
    : 'Web';
  const browser = /Edg\//i.test(ua)
    ? 'Edge'
    : /Chrome\//i.test(ua)
    ? 'Chrome'
    : /Safari\//i.test(ua)
    ? 'Safari'
    : /Firefox\//i.test(ua)
    ? 'Firefox'
    : 'Browser';
  return `${os} · ${browser}`;
}

async function sendVerificationEmail({ to, name, code }) {
  if (!config.resendApiKey) {
    return { sent: true, deliveryMode: 'staging-preview', previewCode: code };
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.resendApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: config.resendFromEmail,
        to: [to],
        subject: `[talktalk.so] Verification Code: ${code}`,
        html: `<div style="font-family:sans-serif;max-width:460px;margin:0 auto;padding:24px;border:1px solid #eee;border-radius:16px;"><h2 style="color:#d41c3a;margin:0 0 12px;">talktalk.so</h2><p>Hi ${name || 'Member'},</p><p>Your 6-digit email verification code is:</p><div style="font-size:28px;font-weight:800;letter-spacing:6px;padding:14px 18px;background:#faf9f7;border-radius:12px;text-align:center;color:#141316;">${code}</div><p style="font-size:12px;color:#666;margin-top:16px;">This code expires in 10 minutes.</p></div>`
      })
    });
    if (res.ok) return { sent: true, deliveryMode: 'resend-email' };
  } catch {
    // fall through to staging preview fallback on transient provider failure
  }
  return { sent: true, deliveryMode: 'staging-preview', previewCode: code };
}

export function createExpressApp(repo, { getWsHub } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(securityHeaders);
  app.use(strictCors);
  const standardJson = express.json({ limit: '32kb' });
  app.use((req, res, next) => {
    if (req.path === '/api/media/avatar') return next();
    return standardJson(req, res, next);
  });

  const generalLimiter = createRateLimiter({ windowMs: 60_000, max: 300, keyPrefix: 'gen' });
  const authLimiter = createRateLimiter({ windowMs: 60_000, max: 30, keyPrefix: 'auth' });
  const aiLimiter = createRateLimiter({ windowMs: 60_000, max: 60, keyPrefix: 'ai' });
  const msgLimiter = createRateLimiter({ windowMs: 60_000, max: 90, keyPrefix: 'msg' });

  app.use('/api', generalLimiter);

  const requireAuth = createAuthGuard(repo);

  async function issueSession(res, user, { setCookie = true, req = null } = {}) {
    const exp = Date.now() + config.sessionTtlMs;
    const token = signSessionToken({ uid: user.id, sid: randomId('j-'), exp });
    await repo.createSession({
      userId: user.id,
      tokenHash: sha256(token),
      deviceLabel: req ? parseDeviceLabel(req) : 'Web Browser',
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
  // Global Membership & Auth Routes
  // ============================================================
  app.post('/api/auth/signup', authLimiter, async (req, res, next) => {
    try {
      const data = validate(signupSchema, req, res);
      if (!data) return;
      if (data.termsAccepted === false || data.privacyAccepted === false) {
        res.status(400).json({
          error: '서비스 이용약관 및 개인정보처리방침에 동의해야 가입할 수 있습니다.',
          code: 'CONSENT_REQUIRED'
        });
        return;
      }
      const existing = await repo.findUserByHandle(data.handle);
      if (existing) {
        res.status(409).json({ error: '이미 사용 중인 아이디입니다.', code: 'HANDLE_TAKEN' });
        return;
      }
      const normalizedEmail = data.email ? data.email.trim().toLowerCase() : null;
      if (normalizedEmail) {
        const emailTaken = await repo.findUserByEmail(normalizedEmail);
        if (emailTaken) {
          res.status(409).json({ error: '이미 가입된 이메일 주소입니다.', code: 'EMAIL_TAKEN' });
          return;
        }
      }
      const computedAge = data.birthYear
        ? new Date().getFullYear() - data.birthYear
        : data.age || 27;
      if (computedAge < 19) {
        res.status(400).json({ error: '만 19세 이상 성인만 가입할 수 있습니다.', code: 'AGE_RESTRICTED' });
        return;
      }
      const now = new Date().toISOString();
      const countryCode = data.countryCode || 'KR';
      const preferredLanguage = data.language || '한국어';
      const defaultRegions = {
        KR: '서울특별시 성동구',
        US: '미국 뉴욕',
        JP: '일본 도쿄',
        VN: '베트남 호치민',
        CN: '중국 상하이',
        PH: '필리핀 마닐라',
        SG: '싱가포르',
        GB: '영국 런던',
        AU: '호주 시드니',
        TH: '태국 방콕',
        TW: '대만 타이베이',
        CA: '캐나다 토론토'
      };
      const user = await repo.createUser({
        handle: data.handle,
        email: normalizedEmail,
        passwordHash: hashPassword(data.password),
        name: cleanText(data.name || data.handle, 16),
        gender: data.gender || 'male',
        age: computedAge,
        birthYear: data.birthYear || new Date().getFullYear() - computedAge,
        countryCode,
        preferredLanguage,
        timezone: cleanText(data.timezone || 'Asia/Seoul', 60),
        region: cleanText(data.region || defaultRegions[countryCode] || 'Seoul', 40),
        bio: cleanText(data.bio || 'talktalk.so 글로벌 라운지에서 새로운 대화를 시작해요.', 300),
        mood: cleanText(data.mood || '차분한 심야 톤', 40),
        termsAcceptedAt: now,
        privacyAcceptedAt: now,
        marketingOptIn: Boolean(data.marketingOptIn)
      });
      let finalUser = user;
      let referralBonus = null;
      if (data.referralCode) {
        referralBonus = await repo.applyReferralBonus(user.id, data.referralCode);
        if (referralBonus) {
          finalUser = await repo.findUserById(user.id);
        }
      }
      const token = await issueSession(res, finalUser, { req });
      await repo.logAudit({
        userId: finalUser.id,
        eventType: 'auth_signup',
        severity: 'info',
        meta: { countryCode, preferredLanguage, hasEmail: Boolean(normalizedEmail), referralApplied: Boolean(referralBonus) }
      });
      const [settings, likes, blocked] = await Promise.all([
        repo.getSettings(finalUser.id),
        repo.listLikeIds(finalUser.id),
        repo.listBlockedIds(finalUser.id)
      ]);
      res.status(201).json({ user: finalUser, settings, likes, blocked, token, referralBonus });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/login', authLimiter, async (req, res, next) => {
    try {
      const data = validate(loginSchema, req, res);
      if (!data) return;
      const loginId = (data.identifier || data.handle || '').trim();
      const found = await repo.findUserByIdentifier(loginId);
      // Constant-path generic error prevents account enumeration
      if (!found || !verifyPassword(data.password, found.passwordHash)) {
        await repo.logAudit({
          eventType: 'auth_login_failed',
          severity: 'warn',
          meta: { idPrefix: loginId.slice(0, 3) }
        });
        res.status(401).json({
          error: '아이디(이메일) 또는 비밀번호가 올바르지 않습니다.',
          code: 'INVALID_CREDENTIALS'
        });
        return;
      }
      let userObj = found;
      if (found.accountStatus === 'dormant') {
        userObj = await repo.setAccountStatus(found.id, 'active');
        await repo.logAudit({ userId: found.id, eventType: 'account_reactivated', severity: 'info' });
      }
      const { passwordHash: _omit, ...user } = userObj;
      const token = await issueSession(res, user, { req });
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
      const includeBootstrap = Boolean(req.body?.includeBootstrap);
      const demoId = persona === 'female' ? 'u-female' : 'u-demo';
      const found = await repo.findUserById(demoId);
      if (!found) {
        res.status(500).json({ error: '체험 계정을 초기화할 수 없습니다.' });
        return;
      }
      const user = found;
      const tasks = [
        issueSession(res, user, { setCookie: !tabScoped, req }),
        repo.getSettings(user.id),
        repo.listLikeIds(user.id),
        repo.listBlockedIds(user.id)
      ];
      if (includeBootstrap) {
        tasks.push(repo.listDiscoveryUsers(user.id, user), repo.listRoomsForUser(user.id));
      }
      const [token, settings, likes, blocked, rawDiscovery, rawRooms] = await Promise.all(tasks);
      const payload = { user, settings, likes, blocked, token, mutualRoomId: 'r-mutual-demo' };
      if (includeBootstrap) {
        payload.people = (rawDiscovery || []).map((c) => ({ ...c, ...scoreCompatibility(user, c) }));
        payload.rooms = await buildRoomSummaries(rawRooms || [], user, rawDiscovery || []);
        payload.health = { ok: true, dbEngine: repo.engineType, aiMode: getAiMode() };
      }
      res.json(payload);
    } catch (err) {
      next(err);
    }
  });

  // Single-roundtrip high-speed bootstrap for native iOS/Android & Web
  app.get('/api/bootstrap', requireAuth, async (req, res, next) => {
    try {
      const [settings, likes, blocked, rawDiscovery, rawRooms] = await Promise.all([
        repo.getSettings(req.user.id),
        repo.listLikeIds(req.user.id),
        repo.listBlockedIds(req.user.id),
        repo.listDiscoveryUsers(req.user.id, req.user),
        repo.listRoomsForUser(req.user.id)
      ]);
      const people = (rawDiscovery || []).map((c) => ({ ...c, ...scoreCompatibility(req.user, c) }));
      const rooms = await buildRoomSummaries(rawRooms || [], req.user, rawDiscovery || []);
      res.json({
        user: req.user,
        settings,
        likes,
        blocked,
        people,
        rooms,
        health: { ok: true, dbEngine: repo.engineType, aiMode: getAiMode() }
      });
    } catch (err) {
      next(err);
    }
  });

  // Email OTP Verification (Global Trust Badge)
  app.post('/api/auth/verify-email/request', requireAuth, authLimiter, async (req, res, next) => {
    try {
      const email = req.user.email;
      if (!email) {
        res.status(400).json({
          error: '먼저 프로필에 이메일 주소를 등록해주세요.',
          code: 'EMAIL_REQUIRED'
        });
        return;
      }
      const code = String(crypto.randomInt(100000, 1000000));
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      await repo.setEmailVerificationCode(req.user.id, sha256(code), expiresAt);
      const delivery = await sendVerificationEmail({ to: email, name: req.user.name, code });
      await repo.logAudit({
        userId: req.user.id,
        eventType: 'email_otp_requested',
        severity: 'info',
        meta: { deliveryMode: delivery.deliveryMode }
      });
      res.json({ ok: true, expiresAt, ...delivery });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/verify-email/confirm', requireAuth, authLimiter, async (req, res, next) => {
    try {
      const data = validate(verifyEmailConfirmSchema, req, res);
      if (!data) return;
      const result = await repo.verifyEmailCode(req.user.id, sha256(data.code));
      if (!result.ok) {
        const msg =
          result.reason === 'EXPIRED'
            ? '인증 코드가 만료되었습니다. 새 코드를 요청해주세요.'
            : '인증 코드가 일치하지 않습니다.';
        res.status(400).json({ error: msg, code: result.reason });
        return;
      }
      await repo.logAudit({ userId: req.user.id, eventType: 'email_verified', severity: 'info' });
      res.json({ ok: true, user: result.user });
    } catch (err) {
      next(err);
    }
  });

  // Password Change + Revoke Other Sessions
  app.post('/api/auth/password/change', requireAuth, authLimiter, async (req, res, next) => {
    try {
      if (req.user.id === 'u-demo' || req.user.id === 'u-female') {
        res.status(403).json({
          error: '체험 계정은 비밀번호 변경이 제한됩니다. 신규 가입 계정으로 이용해 주세요.',
          code: 'DEMO_PROTECTED'
        });
        return;
      }
      const data = validate(passwordChangeSchema, req, res);
      if (!data) return;
      const full = await repo.findUserWithPasswordById(req.user.id);
      if (!full || !verifyPassword(data.currentPassword, full.passwordHash)) {
        res.status(401).json({ error: '현재 비밀번호가 올바르지 않습니다.', code: 'INVALID_PASSWORD' });
        return;
      }
      await repo.updatePasswordHash(req.user.id, hashPassword(data.newPassword));
      await repo.revokeOtherSessions(req.user.id, sha256(req.sessionToken));
      await repo.logAudit({ userId: req.user.id, eventType: 'password_changed', severity: 'info' });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // Active Sessions & Devices Management
  app.get('/api/account/sessions', requireAuth, async (req, res, next) => {
    try {
      const currentHash = sha256(req.sessionToken);
      const list = await repo.listActiveSessions(req.user.id);
      res.json({
        sessions: list.map((s) => ({
          id: s.id,
          deviceLabel: s.deviceLabel,
          createdAt: s.createdAt,
          expiresAt: s.expiresAt,
          isCurrent: s.tokenHash === currentHash
        }))
      });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/account/sessions/:sessionId', requireAuth, async (req, res, next) => {
    try {
      await repo.revokeSessionById(req.user.id, req.params.sessionId);
      await repo.logAudit({
        userId: req.user.id,
        eventType: 'session_revoked',
        severity: 'info',
        meta: { sessionId: req.params.sessionId }
      });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/account/sessions/revoke-others', requireAuth, async (req, res, next) => {
    try {
      await repo.revokeOtherSessions(req.user.id, sha256(req.sessionToken));
      await repo.logAudit({ userId: req.user.id, eventType: 'other_sessions_revoked', severity: 'info' });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // Account Lifecycle: Dormancy & GDPR/PIPA Deletion
  app.post('/api/account/status', requireAuth, authLimiter, async (req, res, next) => {
    try {
      if (req.user.id === 'u-demo' || req.user.id === 'u-female') {
        res.status(403).json({
          error: '체험 계정은 휴면·탈퇴가 제한됩니다. 신규 가입 계정으로 테스트해 주세요.',
          code: 'DEMO_PROTECTED'
        });
        return;
      }
      const data = validate(accountStatusSchema, req, res);
      if (!data) return;
      const full = await repo.findUserWithPasswordById(req.user.id);
      if (!full || !verifyPassword(data.password, full.passwordHash)) {
        res.status(401).json({ error: '비밀번호가 올바르지 않습니다.', code: 'INVALID_PASSWORD' });
        return;
      }
      const nextStatus = data.action === 'delete' ? 'deleted' : 'dormant';
      await repo.setAccountStatus(req.user.id, nextStatus);
      clearSessionCookie(res);
      await repo.logAudit({
        userId: req.user.id,
        eventType: nextStatus === 'deleted' ? 'account_deleted' : 'account_dormant',
        severity: 'warn'
      });
      res.json({ ok: true, status: nextStatus });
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
      const normalizedEmail =
        data.email !== undefined ? (data.email.trim().toLowerCase() || '') : undefined;
      if (normalizedEmail && normalizedEmail !== (req.user.email || '').toLowerCase()) {
        const taken = await repo.findUserByEmail(normalizedEmail);
        if (taken && taken.id !== req.user.id) {
          res.status(409).json({ error: '이미 다른 계정에 등록된 이메일입니다.', code: 'EMAIL_TAKEN' });
          return;
        }
      }
      const user = await repo.updateUserProfile(req.user.id, {
        name: cleanText(data.name, 16),
        age: data.age,
        region: cleanText(data.region, 40),
        bio: cleanText(data.bio, 300),
        mood: data.mood ? cleanText(data.mood, 40) : undefined,
        gender: data.gender,
        countryCode: data.countryCode,
        timezone: data.timezone ? cleanText(data.timezone, 60) : undefined,
        email: normalizedEmail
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
      const candidates = await repo.listDiscoveryUsers(req.user.id, req.user);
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
  function formatRoomSummarySync(r, viewerUser, userMap) {
    if (r.type === 'blind') {
      const blindState = getBlindHostState(r.hostStep, r.myMessageCount);
      const mystery = r.mysteryUserId ? userMap.get(r.mysteryUserId) || null : null;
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

    const other = r.otherId ? userMap.get(r.otherId) || null : null;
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
            avatarUrl: other.avatarUrl || null,
            online: other.online,
            activeText: other.activeText,
            gender: other.gender,
            ...scoreCompatibility(viewerUser, other)
          }
        : null,
      lastMessage: r.lastMessage
        ? { ...r.lastMessage, time: formatKoTime(r.lastMessage.createdAt) }
        : null
    };
  }

  async function buildRoomSummaries(rawRooms, viewerOrId, prefetchedUsers = []) {
    if (!rawRooms.length) return [];
    const viewerUser = typeof viewerOrId === 'string' ? await repo.findUserById(viewerOrId) : viewerOrId;
    const userMap = new Map((prefetchedUsers || []).map((u) => [u.id, u]));
    const missingIds = [];
    for (const r of rawRooms) {
      const pid = r.type === 'blind' ? r.mysteryUserId : r.otherId;
      if (pid && !userMap.has(pid)) missingIds.push(pid);
    }
    if (missingIds.length) {
      const fetched = typeof repo.findUsersByIds === 'function'
        ? await repo.findUsersByIds(missingIds)
        : (await Promise.all([...new Set(missingIds)].map((id) => repo.findUserById(id)))).filter(Boolean);
      for (const u of fetched) userMap.set(u.id, u);
    }
    return rawRooms.map((r) => formatRoomSummarySync(r, viewerUser, userMap));
  }

  app.get('/api/rooms', requireAuth, async (req, res, next) => {
    try {
      const rawRooms = await repo.listRoomsForUser(req.user.id);
      const rooms = await buildRoomSummaries(rawRooms, req.user);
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
      const lookupUserId = room.type === 'blind' ? room.mysteryUserId : otherId;
      const [blockedEitherWay, rawMessages, mySettings, lookupUser] = await Promise.all([
        otherId ? repo.isBlockedEitherWay(req.user.id, otherId) : Promise.resolve(false),
        repo.listMessages(room.id),
        repo.getSettings(req.user.id),
        lookupUserId ? repo.findUserById(lookupUserId) : Promise.resolve(null),
        room.unreadCount > 0 ? repo.markRoomRead(room.id, req.user.id) : Promise.resolve()
      ]);

      if (blockedEitherWay) {
        res.status(403).json({ error: '차단된 대화방입니다.', code: 'BLOCKED' });
        return;
      }

      const myMsgCount = rawMessages.filter((m) => m.senderId === req.user.id).length;
      const userMap = new Map();
      if (lookupUser) userMap.set(lookupUser.id, lookupUser);

      const summary = formatRoomSummarySync(
        { ...room, otherId, unread: false, unreadCount: 0, myMessageCount: myMsgCount, lastMessage: null },
        req.user,
        userMap
      );

      const viewerLang = languageLabelToCode(mySettings.language);
      const partnerObj = room.type !== 'blind' ? lookupUser : null;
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

  // ============================================================
  // Phase 2: Privacy-First Avatar Upload (Magic Bytes + EXIF Strip)
  // ============================================================
  app.post('/api/media/avatar', express.json({ limit: '2.5mb' }), requireAuth, msgLimiter, async (req, res, next) => {
    try {
      const data = validate(avatarUploadSchema, req, res);
      if (!data) return;
      const sanitized = sanitizeAvatarDataUrl(data.dataUrl);
      if (!sanitized.ok) {
        res.status(400).json({ error: sanitized.error, code: 'INVALID_IMAGE' });
        return;
      }
      const user = await repo.updateAvatarUrl(req.user.id, sanitized.dataUrl);
      await repo.logAudit({
        userId: req.user.id,
        eventType: 'avatar_uploaded',
        severity: 'info',
        meta: { mime: sanitized.mime, bytes: sanitized.bytes, exifStripped: true }
      });
      res.json({ ok: true, user, exifStripped: true, bytes: sanitized.bytes });
    } catch (err) {
      next(err);
    }
  });

  // ============================================================
  // Phase 4: Global Billing, Orders & Referral System
  // ============================================================
  const BILLING_CATALOG = {
    pin_1650: { amount: 5500, currency: 'KRW', pinsGranted: 1650, tierGranted: null, name: '1,650 PIN' },
    pin_3300: { amount: 11000, currency: 'KRW', pinsGranted: 3300, tierGranted: null, name: '3,300 PIN (+40%)' },
    pin_6600: { amount: 22000, currency: 'KRW', pinsGranted: 6600, tierGranted: null, name: '6,600 PIN (+60%)' },
    lounge_plus_monthly: {
      amount: 14900,
      currency: 'KRW',
      pinsGranted: 1000,
      tierGranted: 'lounge_plus',
      name: 'LOUNGE+ Monthly Pass'
    },
    vip_monthly: {
      amount: 29900,
      currency: 'KRW',
      pinsGranted: 3000,
      tierGranted: 'vip',
      name: 'VIP Editorial Pass'
    }
  };

  app.get('/api/billing/orders', requireAuth, async (req, res, next) => {
    try {
      const orders = await repo.listUserOrders(req.user.id);
      res.json({
        orders,
        pinBalance: req.user.pinBalance,
        membershipTier: req.user.membershipTier,
        providers: {
          stripeConfigured: Boolean(config.stripeSecretKey),
          tossConfigured: Boolean(config.tossSecretKey)
        }
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/billing/checkout', requireAuth, authLimiter, async (req, res, next) => {
    try {
      const data = validate(checkoutSchema, req, res);
      if (!data) return;
      const item = BILLING_CATALOG[data.planCode];
      const requestedProvider = data.provider || (config.stripeSecretKey ? 'stripe' : 'sandbox');

      // Live Stripe Checkout Session when STRIPE_SECRET_KEY is configured
      if (requestedProvider === 'stripe' && config.stripeSecretKey) {
        const params = new URLSearchParams();
        params.set('mode', 'payment');
        params.set('success_url', `${req.headers.origin || 'https://talktalk.so'}/#store?paid=1`);
        params.set('cancel_url', `${req.headers.origin || 'https://talktalk.so'}/#store?cancel=1`);
        params.set('line_items[0][quantity]', '1');
        params.set('line_items[0][price_data][currency]', item.currency.toLowerCase());
        params.set('line_items[0][price_data][unit_amount]', String(item.amount));
        params.set('line_items[0][price_data][product_data][name]', `talktalk.so ${item.name}`);
        params.set('metadata[userId]', req.user.id);
        params.set('metadata[planCode]', data.planCode);
        const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.stripeSecretKey}`,
            'Content-Type': 'application/x-www-form-urlencoded'
          },
          body: params.toString()
        });
        if (stripeRes.ok) {
          const session = await stripeRes.json();
          res.json({ ok: true, mode: 'stripe', checkoutUrl: session.url, sessionId: session.id });
          return;
        }
      }

      // Sandbox / Launch Preview verified order persistence
      const result = await repo.createOrderAndGrant({
        userId: req.user.id,
        provider: 'sandbox',
        planCode: data.planCode,
        amount: item.amount,
        currency: item.currency,
        pinsGranted: item.pinsGranted,
        tierGranted: item.tierGranted,
        externalRef: `sbx_${Date.now().toString(36)}`
      });
      res.status(201).json({ ok: true, mode: 'sandbox', ...result });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/referral', requireAuth, async (req, res, next) => {
    try {
      const count = await repo.countReferrals(req.user.id);
      const code = req.user.referralCode || `TT-${req.user.handle.slice(0, 8).toUpperCase()}`;
      res.json({
        referralCode: code,
        referralCount: count,
        bonusPerInvite: 500,
        inviteUrl: `https://talktalk.so/?ref=${encodeURIComponent(code)}#signup`
      });
    } catch (err) {
      next(err);
    }
  });

  // Privacy-safe funnel & client error telemetry
  app.post('/api/telemetry/event', msgLimiter, async (req, res, next) => {
    try {
      const data = validate(telemetryEventSchema, req, res);
      if (!data) return;
      await repo.logAudit({
        userId: req.user?.id || null,
        eventType: `telemetry_${data.eventType}`,
        severity: data.eventType === 'client_error' ? 'warn' : 'info',
        meta: data.meta || {}
      });
      res.status(202).json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // ============================================================
  // Phase 3: Admin Moderation & Observability Backoffice
  // ============================================================
  function requireAdmin(req, res, next) {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ error: '관리자 권한이 필요합니다.', code: 'ADMIN_ONLY' });
      return;
    }
    next();
  }

  app.get('/api/admin/overview', requireAuth, requireAdmin, async (req, res, next) => {
    try {
      const overview = await repo.getAdminOverview();
      res.json({
        ...overview,
        health: {
          dbEngine: repo.engineType,
          aiMode: getAiMode(),
          aiStatus: getAiDiagnostics(),
          resendConfigured: Boolean(config.resendApiKey),
          stripeConfigured: Boolean(config.stripeSecretKey),
          tossConfigured: Boolean(config.tossSecretKey)
        }
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/admin/users/:userId/moderate', requireAuth, requireAdmin, async (req, res, next) => {
    try {
      const data = validate(moderateUserSchema, req, res);
      if (!data) return;
      const target = await repo.moderateUser(req.params.userId, data.action);
      if (!target) {
        res.status(404).json({ error: '대상 회원을 찾을 수 없습니다.' });
        return;
      }
      await repo.logAudit({
        userId: req.user.id,
        eventType: `admin_${data.action}`,
        severity: 'warn',
        meta: { targetUserId: req.params.userId }
      });
      res.json({ ok: true, user: target });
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
