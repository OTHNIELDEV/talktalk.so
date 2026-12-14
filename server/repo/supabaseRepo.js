import { createClient } from '@supabase/supabase-js';
import { hashPassword, randomId } from '../security/crypto.js';
import { ALL_SEED_PERSONAS, MALE_SEED_PERSONAS, SEED_PERSONAS } from '../seedData.js';

function mapUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    handle: row.handle,
    email: row.email || '',
    name: row.name,
    gender: row.gender || 'female',
    age: row.age,
    birthYear: row.birth_year || null,
    countryCode: row.country_code || 'KR',
    preferredLanguage: row.preferred_language || '한국어',
    timezone: row.timezone || 'Asia/Seoul',
    membershipTier: row.membership_tier || 'free',
    emailVerified: Boolean(row.email_verified),
    accountStatus: row.account_status || 'active',
    termsAcceptedAt: row.terms_accepted_at || null,
    privacyAcceptedAt: row.privacy_accepted_at || null,
    marketingOptIn: Boolean(row.marketing_opt_in),
    avatarUrl: row.avatar_url || null,
    role: row.role || 'member',
    pinBalance: Number.isFinite(row.pin_balance) ? row.pin_balance : 200,
    referralCode:
      row.referral_code ||
      `TT-${String(row.handle || 'USER').replace(/[^a-zA-Z0-9]/g, '').slice(0, 10).toUpperCase()}`,
    referredBy: row.referred_by || null,
    region: row.region,
    distance: row.distance || '2.5km',
    bio: row.bio || '',
    mood: row.mood || '차분한 심야 톤',
    purpose: row.purpose || '데이트',
    tags: Array.isArray(row.tags_json) ? row.tags_json : [],
    interests: Array.isArray(row.interests_json) ? row.interests_json : [],
    image: row.image_idx || 0,
    voiceDuration: row.voice_duration || null,
    voiceMood: row.voice_mood || '따뜻한 카페 톤',
    hello: row.hello_text || '안녕하세요! 반가워요.',
    helloTranslated: row.hello_translated || '',
    todayCaption: row.today_caption || '',
    aiReplies: row.ai_replies_json || {},
    isPersona: Boolean(row.is_persona),
    online: Boolean(row.online),
    activeText: row.active_text || '방금 접속',
    createdAt: row.created_at
  };
}

function mapSettings(row) {
  if (!row) {
    return {
      notifications: true,
      voice: true,
      public: true,
      translate: false,
      font: '보통',
      translation: '자동',
      language: '한국어',
      blindNickname: '가을같은편지'
    };
  }
  return {
    notifications: Boolean(row.notifications),
    voice: Boolean(row.voice),
    public: Boolean(row.is_public),
    translate: Boolean(row.translate),
    font: row.font || '보통',
    translation: row.translation_mode || '자동',
    language: row.language || '한국어',
    blindNickname: row.blind_nickname || '가을같은편지'
  };
}

export function createSupabaseRepo(supabaseUrl, serviceRoleKey, bridgeSecret = '') {
  const baseUrl = supabaseUrl.replace(/\/+$/, '');
  const useBridge = !serviceRoleKey && Boolean(bridgeSecret);

  const customFetch = useBridge
    ? (input, init = {}) => {
        const rawUrl = typeof input === 'string' ? input : input.url;
        const parsed = new URL(rawUrl);
        const restPrefix = '/rest/v1/';
        if (!parsed.pathname.startsWith(restPrefix)) {
          throw new Error('Bridge only allows /rest/v1/* endpoints');
        }
        const subPath = parsed.pathname.slice(restPrefix.length);
        const target = `${baseUrl}/functions/v1/ttso-db/${subPath}${parsed.search}`;
        const headers = new Headers(init.headers || {});
        headers.delete('authorization');
        headers.delete('apikey');
        headers.set('x-tt-bridge-key', bridgeSecret);
        return fetch(target, { ...init, headers });
      }
    : undefined;

  const sb = createClient(baseUrl, serviceRoleKey || 'bridge-placeholder-key', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: customFetch ? { fetch: customFetch } : undefined
  });

  let seeded = false;
  async function ensureSeeded() {
    if (seeded) return;
    const { data: femaleDemo } = await sb
      .from('tt_users')
      .select('id')
      .eq('id', 'u-female')
      .maybeSingle();
    if (femaleDemo) {
      seeded = true;
      return;
    }
    const personaPass = hashPassword(randomId('persona-lock-'));
    const userRows = ALL_SEED_PERSONAS.map((p) => ({
      id: p.id,
      handle: p.handle,
      password_hash: personaPass,
      name: p.name,
      gender: p.gender || 'female',
      age: p.age,
      region: p.region,
      distance: p.distance,
      bio: p.bio,
      mood: p.mood,
      purpose: p.purpose,
      tags_json: p.tags,
      interests_json: p.interests,
      image_idx: p.imageIdx,
      voice_duration: p.voiceDuration,
      voice_mood: p.voiceMood,
      hello_text: p.helloText,
      hello_translated: p.helloTranslated,
      today_caption: p.todayCaption,
      ai_replies_json: p.aiReplies,
      is_persona: true,
      online: p.online,
      active_text: p.activeText
    }));
    userRows.push(
      {
        id: 'u-demo',
        handle: 'talktalk_so',
        password_hash: hashPassword('demo1234!'),
        name: '민준',
        gender: 'male',
        age: 29,
        region: '서울특별시 성동구',
        distance: '1.2km',
        bio: '늦은 밤 LP 음악과 따뜻한 대화 한 잔을 좋아해요.',
        mood: '차분한 심야 톤',
        purpose: '데이트',
        tags_json: ['한국어', '음악'],
        interests_json: ['카페투어', 'LP음악', '전시회'],
        image_idx: 11,
        voice_duration: '0:14',
        voice_mood: '차분한 심야 톤',
        hello_text: '안녕하세요! 오늘 하루는 어떠셨나요?',
        hello_translated: '',
        today_caption: '',
        ai_replies_json: {},
        is_persona: false,
        online: true,
        active_text: '방금 접속'
      },
      {
        id: 'u-female',
        handle: 'talktalk_her',
        password_hash: hashPassword('demo1234!'),
        name: '서아',
        gender: 'female',
        age: 27,
        region: '서울특별시 용산구',
        distance: '1.4km',
        bio: '전시회와 따뜻한 카페 대화를 좋아해요. 매너 있고 편안한 대화를 기다려요 🌷',
        mood: '포근한 오후 톤',
        purpose: '데이트',
        tags_json: ['한국어', '영어'],
        interests_json: ['카페투어', '전시회', '플라워'],
        image_idx: 5,
        voice_duration: '0:13',
        voice_mood: '포근한 오후 톤',
        hello_text: '안녕하세요! 편하게 대화 나눠요 🌷',
        hello_translated: '',
        today_caption: '',
        ai_replies_json: {},
        is_persona: false,
        online: true,
        active_text: '방금 접속'
      }
    );
    await sb.from('tt_users').upsert(userRows, { onConflict: 'id' });
    await sb.from('tt_user_settings').upsert(
      [
        { user_id: 'u-demo', translate: true },
        { user_id: 'u-female', translate: true, blind_nickname: '달빛편지' }
      ],
      { onConflict: 'user_id' }
    );
    await sb.from('tt_likes').upsert(
      [
        ...['u-female', 'p-2', 'p-4', 'p-9', 'p-10'].map((target_id) => ({ user_id: 'u-demo', target_id })),
        ...['u-demo', 'm-1', 'm-3', 'm-4'].map((target_id) => ({ user_id: 'u-female', target_id }))
      ],
      { onConflict: 'user_id,target_id' }
    );

    // Shared Mutual Verification Room between Male (u-demo) & Female (u-female)
    const mutualRoomId = 'r-mutual-demo';
    await sb.from('tt_rooms').upsert({ id: mutualRoomId, type: 'direct', host_step: 0 }, { onConflict: 'id' });
    await sb.from('tt_room_members').upsert(
      [
        { room_id: mutualRoomId, user_id: 'u-demo', unread_count: 1, pinned: true },
        { room_id: mutualRoomId, user_id: 'u-female', unread_count: 1, pinned: true }
      ],
      { onConflict: 'room_id,user_id' }
    );
    await sb.from('tt_messages').upsert(
      {
        id: 'm-seed-mutual-0',
        room_id: mutualRoomId,
        sender_id: 'u-female',
        body: '안녕하세요 민준님! 여기서 남성·여성 양쪽 화면 실시간 대화와 AI 자동번역을 서로 검증해 볼 수 있어요 ✨'
      },
      { onConflict: 'id' }
    );

    for (let i = 0; i < 6; i++) {
      const p = SEED_PERSONAS[i];
      const roomId = `r-demo-${p.id}`;
      await sb.from('tt_rooms').upsert({ id: roomId, type: 'direct', host_step: 0 }, { onConflict: 'id' });
      await sb.from('tt_room_members').upsert(
        [
          { room_id: roomId, user_id: 'u-demo', unread_count: i === 0 || i === 2 ? 1 : 0, pinned: false },
          { room_id: roomId, user_id: p.id, unread_count: 0, pinned: false }
        ],
        { onConflict: 'room_id,user_id' }
      );
      await sb.from('tt_messages').upsert(
        { id: `m-seed-${i}`, room_id: roomId, sender_id: p.id, body: p.helloText },
        { onConflict: 'id' }
      );
    }

    for (let i = 0; i < 5; i++) {
      const m = MALE_SEED_PERSONAS[i];
      const roomId = `r-female-${m.id}`;
      await sb.from('tt_rooms').upsert({ id: roomId, type: 'direct', host_step: 0 }, { onConflict: 'id' });
      await sb.from('tt_room_members').upsert(
        [
          { room_id: roomId, user_id: 'u-female', unread_count: i === 0 || i === 2 ? 1 : 0, pinned: false },
          { room_id: roomId, user_id: m.id, unread_count: 0, pinned: false }
        ],
        { onConflict: 'room_id,user_id' }
      );
      await sb.from('tt_messages').upsert(
        { id: `m-seed-f-${i}`, room_id: roomId, sender_id: m.id, body: m.helloText },
        { onConflict: 'id' }
      );
    }
    seeded = true;
  }

  return {
    engineType: 'supabase-postgres',
    close() {},

    async logAudit({ userId = null, eventType, severity = 'info', meta = {} }) {
      await sb.from('tt_security_audit_logs').insert({
        id: randomId('aud-'),
        user_id: userId,
        event_type: eventType,
        severity,
        meta_json: meta
      });
    },

    async getAuditLogs(limit = 50) {
      const { data } = await sb
        .from('tt_security_audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);
      return (data || []).map((r) => ({ ...r, meta: r.meta_json || {} }));
    },

    async findUserByHandle(handle) {
      await ensureSeeded();
      const { data } = await sb
        .from('tt_users')
        .select('*')
        .ilike('handle', handle)
        .neq('account_status', 'deleted')
        .maybeSingle();
      if (!data) return null;
      return { ...mapUser(data), passwordHash: data.password_hash };
    },

    async findUserByEmail(email) {
      if (!email) return null;
      await ensureSeeded();
      const { data } = await sb
        .from('tt_users')
        .select('*')
        .ilike('email', email)
        .neq('account_status', 'deleted')
        .maybeSingle();
      if (!data) return null;
      return { ...mapUser(data), passwordHash: data.password_hash };
    },

    async findUserByIdentifier(identifier) {
      await ensureSeeded();
      if (identifier.includes('@')) {
        const byEmail = await this.findUserByEmail(identifier);
        if (byEmail) return byEmail;
      }
      return this.findUserByHandle(identifier);
    },

    async findUserById(id) {
      const { data } = await sb.from('tt_users').select('*').eq('id', id).maybeSingle();
      if (data) {
        seeded = true;
        return mapUser(data);
      }
      if (!seeded) {
        await ensureSeeded();
        const { data: retry } = await sb.from('tt_users').select('*').eq('id', id).maybeSingle();
        return mapUser(retry);
      }
      return null;
    },

    async findUsersByIds(ids = []) {
      const unique = [...new Set((ids || []).filter(Boolean))];
      if (!unique.length) return [];
      await ensureSeeded();
      const { data } = await sb.from('tt_users').select('*').in('id', unique);
      return (data || []).map(mapUser);
    },

    async findUserWithPasswordById(id) {
      await ensureSeeded();
      const { data } = await sb.from('tt_users').select('*').eq('id', id).maybeSingle();
      if (!data) return null;
      return { ...mapUser(data), passwordHash: data.password_hash };
    },

    async createUser({
      handle,
      email = null,
      passwordHash,
      name,
      gender = 'male',
      age = 27,
      birthYear = null,
      countryCode = 'KR',
      preferredLanguage = '한국어',
      timezone = 'Asia/Seoul',
      region = '서울특별시 성동구',
      bio = '',
      mood = '차분한 심야 톤',
      termsAcceptedAt = null,
      privacyAcceptedAt = null,
      marketingOptIn = false
    }) {
      await ensureSeeded();
      const id = randomId('u-');
      const now = new Date().toISOString();
      const imageIdx = gender === 'female' ? 5 : 11;
      const { error } = await sb.from('tt_users').insert({
        id,
        handle,
        email: email || null,
        password_hash: passwordHash,
        name: name || handle,
        gender,
        age,
        birth_year: birthYear,
        country_code: countryCode,
        preferred_language: preferredLanguage,
        timezone,
        membership_tier: 'free',
        email_verified: false,
        account_status: 'active',
        terms_accepted_at: termsAcceptedAt || now,
        privacy_accepted_at: privacyAcceptedAt || now,
        marketing_opt_in: Boolean(marketingOptIn),
        referral_code: `TT-${String(handle || 'USER').replace(/[^a-zA-Z0-9]/g, '').slice(0, 10).toUpperCase()}`,
        region,
        bio,
        mood,
        image_idx: imageIdx,
        is_persona: false,
        online: true,
        active_text: '방금 접속'
      });
      if (error) throw new Error(error.message);
      await sb.from('tt_user_settings').insert({
        user_id: id,
        translate: true,
        language: preferredLanguage
      });
      const starterPersonas = (gender === 'female' ? MALE_SEED_PERSONAS : SEED_PERSONAS).slice(0, 2);
      for (const p of starterPersonas) {
        const roomId = randomId('r-');
        await sb.from('tt_rooms').insert({ id: roomId, type: 'direct', host_step: 0 });
        await sb.from('tt_room_members').insert([
          { room_id: roomId, user_id: id, unread_count: 1, pinned: false },
          { room_id: roomId, user_id: p.id, unread_count: 0, pinned: false }
        ]);
        await sb.from('tt_messages').insert({
          id: randomId('m-'),
          room_id: roomId,
          sender_id: p.id,
          body: p.helloText
        });
      }
      return this.findUserById(id);
    },

    async updateUserProfile(userId, { name, age, region, bio, mood, gender, countryCode, timezone, email }) {
      const current = await this.findUserById(userId);
      const patch = { name, age, region, bio };
      if (mood) patch.mood = mood;
      if (gender) patch.gender = gender;
      if (countryCode) patch.country_code = countryCode;
      if (timezone) patch.timezone = timezone;
      if (email !== undefined) {
        patch.email = email || null;
        if (email !== (current?.email || '')) patch.email_verified = false;
      }
      await sb.from('tt_users').update(patch).eq('id', userId);
      return this.findUserById(userId);
    },

    async setEmailVerificationCode(userId, codeHash, expiresAt) {
      await sb
        .from('tt_users')
        .update({ verification_code_hash: codeHash, verification_expires_at: expiresAt })
        .eq('id', userId);
    },

    async verifyEmailCode(userId, codeHash) {
      const { data } = await sb
        .from('tt_users')
        .select('verification_code_hash, verification_expires_at')
        .eq('id', userId)
        .maybeSingle();
      if (!data || !data.verification_code_hash) return { ok: false, reason: 'NO_CODE' };
      if (new Date(data.verification_expires_at).getTime() < Date.now()) {
        return { ok: false, reason: 'EXPIRED' };
      }
      if (data.verification_code_hash !== codeHash) return { ok: false, reason: 'MISMATCH' };
      await sb
        .from('tt_users')
        .update({
          email_verified: true,
          verification_code_hash: null,
          verification_expires_at: null
        })
        .eq('id', userId);
      return { ok: true, user: await this.findUserById(userId) };
    },

    async updatePasswordHash(userId, passwordHash) {
      await sb.from('tt_users').update({ password_hash: passwordHash }).eq('id', userId);
    },

    async setAccountStatus(userId, status) {
      const now = new Date().toISOString();
      if (status === 'deleted') {
        const anonHandle = `deleted_${userId.slice(-8)}_${Date.now().toString(36)}`;
        await sb
          .from('tt_users')
          .update({
            account_status: 'deleted',
            handle: anonHandle,
            email: null,
            name: '탈퇴한 회원',
            bio: '',
            online: false,
            email_verified: false,
            verification_code_hash: null
          })
          .eq('id', userId);
        await sb
          .from('tt_sessions')
          .update({ revoked_at: now })
          .eq('user_id', userId)
          .is('revoked_at', null);
      } else {
        await sb
          .from('tt_users')
          .update({ account_status: status, online: status === 'active' })
          .eq('id', userId);
        if (status === 'dormant') {
          await sb
            .from('tt_sessions')
            .update({ revoked_at: now })
            .eq('user_id', userId)
            .is('revoked_at', null);
        }
      }
      return this.findUserById(userId);
    },

    async createSession({ userId, tokenHash, expiresAt, deviceLabel = 'Web Browser' }) {
      const id = randomId('s-');
      await sb.from('tt_sessions').insert({
        id,
        user_id: userId,
        token_hash: tokenHash,
        device_label: deviceLabel,
        expires_at: expiresAt
      });
      return id;
    },

    async listActiveSessions(userId) {
      const nowIso = new Date().toISOString();
      const { data } = await sb
        .from('tt_sessions')
        .select('id, token_hash, device_label, expires_at, created_at')
        .eq('user_id', userId)
        .is('revoked_at', null)
        .gt('expires_at', nowIso)
        .order('created_at', { ascending: false });
      return (data || []).map((r) => ({
        id: r.id,
        tokenHash: r.token_hash,
        deviceLabel: r.device_label || 'Web Browser',
        expiresAt: r.expires_at,
        createdAt: r.created_at
      }));
    },

    async revokeSessionById(userId, sessionId) {
      await sb
        .from('tt_sessions')
        .update({ revoked_at: new Date().toISOString() })
        .eq('id', sessionId)
        .eq('user_id', userId);
    },

    async revokeOtherSessions(userId, keepTokenHash) {
      await sb
        .from('tt_sessions')
        .update({ revoked_at: new Date().toISOString() })
        .eq('user_id', userId)
        .neq('token_hash', keepTokenHash)
        .is('revoked_at', null);
    },

    async updateAvatarUrl(userId, avatarUrl) {
      await sb.from('tt_users').update({ avatar_url: avatarUrl }).eq('id', userId);
      return this.findUserById(userId);
    },

    async applyReferralBonus(newUserId, referralCode) {
      if (!referralCode) return null;
      const code = String(referralCode).trim().toUpperCase();
      const { data: inviter } = await sb
        .from('tt_users')
        .select('id, pin_balance')
        .ilike('referral_code', code)
        .neq('id', newUserId)
        .eq('account_status', 'active')
        .maybeSingle();
      if (!inviter) return null;
      const newUser = await this.findUserById(newUserId);
      await sb
        .from('tt_users')
        .update({ pin_balance: (inviter.pin_balance || 200) + 500 })
        .eq('id', inviter.id);
      await sb
        .from('tt_users')
        .update({ pin_balance: (newUser?.pinBalance || 200) + 500, referred_by: inviter.id })
        .eq('id', newUserId);
      return { inviterId: inviter.id, bonusPins: 500 };
    },

    async countReferrals(userId) {
      const { count } = await sb
        .from('tt_users')
        .select('id', { count: 'exact', head: true })
        .eq('referred_by', userId);
      return count || 0;
    },

    async createOrderAndGrant({ userId, provider = 'sandbox', planCode, amount, currency = 'KRW', pinsGranted = 0, tierGranted = null, externalRef = null }) {
      const id = randomId('ord-');
      const now = new Date().toISOString();
      const orderMeta = { orderId: id, provider, planCode, amount, currency, pinsGranted, tierGranted, status: 'paid', externalRef };
      // Persist order cleanly in tt_security_audit_logs (works through bridge & direct) + tt_orders when direct
      await this.logAudit({ userId, eventType: 'billing_order', severity: 'info', meta: orderMeta });
      if (!useBridge) {
        await sb.from('tt_orders').insert({
          id,
          user_id: userId,
          provider,
          plan_code: planCode,
          amount,
          currency,
          pins_granted: pinsGranted,
          tier_granted: tierGranted,
          status: 'paid',
          external_ref: externalRef
        });
      }
      const current = await this.findUserById(userId);
      const patch = {};
      if (pinsGranted > 0) patch.pin_balance = (current?.pinBalance || 200) + pinsGranted;
      if (tierGranted) patch.membership_tier = tierGranted;
      if (Object.keys(patch).length) {
        await sb.from('tt_users').update(patch).eq('id', userId);
      }
      const user = await this.findUserById(userId);
      return {
        order: { id, userId, provider, planCode, amount, currency, pinsGranted, tierGranted, status: 'paid', externalRef, createdAt: now },
        user
      };
    },

    async listUserOrders(userId) {
      const { data } = await sb
        .from('tt_security_audit_logs')
        .select('id, meta_json, created_at')
        .eq('user_id', userId)
        .eq('event_type', 'billing_order')
        .order('created_at', { ascending: false })
        .limit(20);
      return (data || []).map((r) => ({
        id: r.meta_json?.orderId || r.id,
        provider: r.meta_json?.provider || 'sandbox',
        planCode: r.meta_json?.planCode || 'pin_1650',
        amount: r.meta_json?.amount || 0,
        currency: r.meta_json?.currency || 'KRW',
        pinsGranted: r.meta_json?.pinsGranted || 0,
        tierGranted: r.meta_json?.tierGranted || null,
        status: r.meta_json?.status || 'paid',
        createdAt: r.created_at
      }));
    },

    async getAdminOverview() {
      const [
        { data: usersRaw },
        { count: totalRooms },
        { count: totalMessages },
        { count: flaggedMessages },
        { data: reportsRaw },
        { count: totalOrders },
        auditLogs
      ] = await Promise.all([
        sb.from('tt_users').select('*').order('created_at', { ascending: false }).limit(50),
        sb.from('tt_rooms').select('id', { count: 'exact', head: true }),
        sb.from('tt_messages').select('id', { count: 'exact', head: true }),
        sb.from('tt_messages').select('id', { count: 'exact', head: true }).not('risk_category', 'is', null),
        sb.from('tt_reports').select('*').order('created_at', { ascending: false }).limit(20),
        sb.from('tt_security_audit_logs').select('id', { count: 'exact', head: true }).eq('event_type', 'billing_order'),
        this.getAuditLogs(25)
      ]);
      const users = (usersRaw || []).map(mapUser);
      const nameById = new Map(users.map((u) => [u.id, u.name]));
      const counts = {
        totalUsers: users.length,
        realUsers: users.filter((u) => !u.isPersona).length,
        verifiedUsers: users.filter((u) => u.emailVerified).length,
        dormantOrDeleted: users.filter((u) => u.accountStatus !== 'active').length,
        totalRooms: totalRooms || 0,
        totalMessages: totalMessages || 0,
        flaggedMessages: flaggedMessages || 0,
        totalReports: (reportsRaw || []).length,
        totalOrders: totalOrders || 0
      };
      const reports = (reportsRaw || []).map((r) => ({
        id: r.id,
        reporterId: r.reporter_id,
        reporterName: nameById.get(r.reporter_id) || r.reporter_id,
        targetId: r.target_id,
        targetName: nameById.get(r.target_id) || r.target_id,
        reason: r.reason,
        createdAt: r.created_at
      }));
      return { counts, users, reports, auditLogs };
    },

    async moderateUser(targetUserId, action) {
      if (action === 'suspend') return this.setAccountStatus(targetUserId, 'dormant');
      if (action === 'restore') return this.setAccountStatus(targetUserId, 'active');
      if (action === 'grant_lounge_plus') {
        await sb.from('tt_users').update({ membership_tier: 'lounge_plus' }).eq('id', targetUserId);
      } else if (action === 'grant_vip') {
        await sb.from('tt_users').update({ membership_tier: 'vip' }).eq('id', targetUserId);
      } else if (action === 'verify_email') {
        await sb.from('tt_users').update({ email_verified: true }).eq('id', targetUserId);
      }
      return this.findUserById(targetUserId);
    },

    async findActiveSessionByTokenHash(tokenHash) {
      const { data } = await sb
        .from('tt_sessions')
        .select('*')
        .eq('token_hash', tokenHash)
        .is('revoked_at', null)
        .maybeSingle();
      if (!data) return null;
      if (new Date(data.expires_at).getTime() < Date.now()) return null;
      return data;
    },

    async revokeSessionByTokenHash(tokenHash) {
      await sb
        .from('tt_sessions')
        .update({ revoked_at: new Date().toISOString() })
        .eq('token_hash', tokenHash);
    },

    async getSettings(userId) {
      const { data } = await sb.from('tt_user_settings').select('*').eq('user_id', userId).maybeSingle();
      return mapSettings(data);
    },

    async updateSettings(userId, patch) {
      const next = { ...(await this.getSettings(userId)), ...patch };
      await sb.from('tt_user_settings').upsert(
        {
          user_id: userId,
          notifications: next.notifications,
          voice: next.voice,
          is_public: next.public,
          translate: next.translate,
          font: next.font,
          translation_mode: next.translation,
          language: next.language,
          blind_nickname: next.blindNickname
        },
        { onConflict: 'user_id' }
      );
      return next;
    },

    async listBlockedIds(userId) {
      const { data } = await sb.from('tt_blocks').select('blocked_id').eq('blocker_id', userId);
      return (data || []).map((r) => r.blocked_id);
    },

    async isBlockedEitherWay(userA, userB) {
      const { data } = await sb
        .from('tt_blocks')
        .select('blocker_id')
        .or(`and(blocker_id.eq.${userA},blocked_id.eq.${userB}),and(blocker_id.eq.${userB},blocked_id.eq.${userA})`)
        .limit(1);
      return Boolean(data && data.length > 0);
    },

    async blockUser(blockerId, blockedId) {
      await sb.from('tt_blocks').upsert({ blocker_id: blockerId, blocked_id: blockedId }, { onConflict: 'blocker_id,blocked_id' });
    },

    async unblockUser(blockerId, blockedId) {
      await sb.from('tt_blocks').delete().eq('blocker_id', blockerId).eq('blocked_id', blockedId);
    },

    async listLikeIds(userId) {
      const { data } = await sb.from('tt_likes').select('target_id').eq('user_id', userId);
      return (data || []).map((r) => r.target_id);
    },

    async toggleLike(userId, targetId) {
      const { data } = await sb
        .from('tt_likes')
        .select('target_id')
        .eq('user_id', userId)
        .eq('target_id', targetId)
        .maybeSingle();
      if (data) {
        await sb.from('tt_likes').delete().eq('user_id', userId).eq('target_id', targetId);
        return false;
      }
      await sb.from('tt_likes').insert({ user_id: userId, target_id: targetId });
      return true;
    },

    async createReport({ reporterId, targetId, reason }) {
      const id = randomId('rep-');
      await sb.from('tt_reports').insert({ id, reporter_id: reporterId, target_id: targetId, reason });
      return id;
    },

    async listDiscoveryUsers(viewerId, viewerObj = null) {
      await ensureSeeded();
      const viewer = viewerObj || (await this.findUserById(viewerId));
      const targetGender = viewer?.gender === 'female' ? 'male' : 'female';
      const [{ data: blocks }, { data }] = await Promise.all([
        sb
          .from('tt_blocks')
          .select('blocker_id, blocked_id')
          .or(`blocker_id.eq.${viewerId},blocked_id.eq.${viewerId}`),
        sb
          .from('tt_users')
          .select('*')
          .eq('gender', targetGender)
          .eq('account_status', 'active')
          .order('is_persona', { ascending: false })
          .order('created_at', { ascending: true })
      ]);
      const excluded = new Set([viewerId]);
      for (const b of blocks || []) {
        excluded.add(b.blocker_id === viewerId ? b.blocked_id : b.blocker_id);
      }
      return (data || []).filter((u) => !excluded.has(u.id)).map(mapUser);
    },

    async listTodayPosts(viewerId) {
      const { data: blocks } = await sb
        .from('tt_blocks')
        .select('blocker_id, blocked_id')
        .or(`blocker_id.eq.${viewerId},blocked_id.eq.${viewerId}`);
      const excluded = new Set();
      for (const b of blocks || []) {
        excluded.add(b.blocker_id === viewerId ? b.blocked_id : b.blocker_id);
      }
      const { data } = await sb
        .from('tt_today_posts')
        .select('id, user_id, body, created_at, tt_users(name, region, image_idx)')
        .order('created_at', { ascending: false })
        .limit(30);
      return (data || [])
        .filter((r) => !excluded.has(r.user_id))
        .map((r) => ({
          id: r.id,
          userId: r.user_id,
          authorName: r.tt_users?.name || '멤버',
          region: r.tt_users?.region || '',
          image: r.tt_users?.image_idx || 0,
          text: r.body,
          createdAt: r.created_at
        }));
    },

    async createTodayPost(userId, body) {
      const id = randomId('tp-');
      const now = new Date().toISOString();
      await sb.from('tt_today_posts').insert({ id, user_id: userId, body, created_at: now });
      const user = await this.findUserById(userId);
      return {
        id,
        userId,
        authorName: user.name,
        region: user.region,
        image: user.image,
        text: body,
        createdAt: now
      };
    },

    async getOrCreateDirectRoom(userA, userB) {
      const { data: mA } = await sb.from('tt_room_members').select('room_id').eq('user_id', userA);
      const { data: mB } = await sb.from('tt_room_members').select('room_id').eq('user_id', userB);
      const setB = new Set((mB || []).map((x) => x.room_id));
      const common = (mA || []).map((x) => x.room_id).filter((id) => setB.has(id));
      if (common.length) {
        const { data: room } = await sb
          .from('tt_rooms')
          .select('id')
          .in('id', common)
          .eq('type', 'direct')
          .limit(1)
          .maybeSingle();
        if (room) return room.id;
      }
      const roomId = randomId('r-');
      await sb.from('tt_rooms').insert({ id: roomId, type: 'direct', host_step: 0 });
      await sb.from('tt_room_members').insert([
        { room_id: roomId, user_id: userA, unread_count: 0, pinned: false },
        { room_id: roomId, user_id: userB, unread_count: 0, pinned: false }
      ]);
      return roomId;
    },

    async getOrCreateBlindRoom(userId) {
      const { data: memberships } = await sb.from('tt_room_members').select('room_id').eq('user_id', userId);
      const ids = (memberships || []).map((m) => m.room_id);
      if (ids.length) {
        const { data: existing } = await sb
          .from('tt_rooms')
          .select('id')
          .in('id', ids)
          .eq('type', 'blind')
          .limit(1)
          .maybeSingle();
        if (existing) return existing.id;
      }
      const candidates = await this.listDiscoveryUsers(userId);
      const mystery = candidates.find((c) => c.id === 'p-5') || candidates[0];
      const roomId = randomId('rb-');
      await sb.from('tt_rooms').insert({
        id: roomId,
        type: 'blind',
        mystery_user_id: mystery?.id || null,
        host_step: 0
      });
      const memberRows = [{ room_id: roomId, user_id: userId, unread_count: 0, pinned: false }];
      if (mystery) memberRows.push({ room_id: roomId, user_id: mystery.id, unread_count: 0, pinned: false });
      await sb.from('tt_room_members').insert(memberRows);
      if (mystery) {
        await sb.from('tt_messages').insert({
          id: randomId('m-'),
          room_id: roomId,
          sender_id: mystery.id,
          body: '안녕하세요! AI 살롱 호스트가 연결해 준 익명의 상대예요. 편하게 첫 질문부터 골라볼까요? 🌙'
        });
      }
      return roomId;
    },

    async getRoomForMember(roomId, userId) {
      const [{ data: room }, { data: allMembers }] = await Promise.all([
        sb.from('tt_rooms').select('*').eq('id', roomId).maybeSingle(),
        sb.from('tt_room_members').select('user_id, unread_count, pinned').eq('room_id', roomId)
      ]);
      if (!room) return null;
      const member = (allMembers || []).find((m) => m.user_id === userId);
      if (!member) return null;
      return {
        id: room.id,
        type: room.type,
        mysteryUserId: room.mystery_user_id,
        hostStep: room.host_step,
        unreadCount: member.unread_count,
        pinned: Boolean(member.pinned),
        memberIds: (allMembers || []).map((m) => m.user_id),
        createdAt: room.created_at
      };
    },

    async listRoomsForUser(userId) {
      const [{ data: memberships }, { data: blocks }] = await Promise.all([
        sb
          .from('tt_room_members')
          .select('room_id, unread_count, pinned, tt_rooms(*)')
          .eq('user_id', userId)
          .order('pinned', { ascending: false }),
        sb
          .from('tt_blocks')
          .select('blocker_id, blocked_id')
          .or(`blocker_id.eq.${userId},blocked_id.eq.${userId}`)
      ]);

      const validMemberships = (memberships || []).filter((m) => m.tt_rooms);
      if (!validMemberships.length) return [];

      const blockedSet = new Set();
      for (const b of blocks || []) {
        blockedSet.add(b.blocker_id === userId ? b.blocked_id : b.blocker_id);
      }

      const roomIds = validMemberships.map((m) => m.tt_rooms.id);
      const blindRoomIds = validMemberships.filter((m) => m.tt_rooms.type === 'blind').map((m) => m.tt_rooms.id);

      const [{ data: allPeers }, { data: recentMsgs }, blindMsgsRes] = await Promise.all([
        sb.from('tt_room_members').select('room_id, user_id').in('room_id', roomIds),
        sb
          .from('tt_messages')
          .select('id, room_id, sender_id, body, created_at')
          .in('room_id', roomIds)
          .order('created_at', { ascending: false })
          .limit(Math.max(40, roomIds.length * 10)),
        blindRoomIds.length
          ? sb
              .from('tt_messages')
              .select('room_id')
              .in('room_id', blindRoomIds)
              .eq('sender_id', userId)
          : Promise.resolve({ data: [] })
      ]);

      const peersByRoom = new Map();
      for (const p of allPeers || []) {
        if (!peersByRoom.has(p.room_id)) peersByRoom.set(p.room_id, []);
        peersByRoom.get(p.room_id).push(p.user_id);
      }

      const lastMsgByRoom = new Map();
      for (const msg of recentMsgs || []) {
        if (!lastMsgByRoom.has(msg.room_id)) {
          lastMsgByRoom.set(msg.room_id, msg);
        }
      }

      const blindCountByRoom = new Map();
      for (const bm of blindMsgsRes?.data || []) {
        blindCountByRoom.set(bm.room_id, (blindCountByRoom.get(bm.room_id) || 0) + 1);
      }

      const results = [];
      for (const m of validMemberships) {
        const r = m.tt_rooms;
        const peers = peersByRoom.get(r.id) || [];
        const otherId = peers.find((id) => id !== userId) || r.mystery_user_id;
        if (otherId && blockedSet.has(otherId)) continue;
        const lastMsg = lastMsgByRoom.get(r.id) || null;
        results.push({
          id: r.id,
          type: r.type,
          otherId,
          mysteryUserId: r.mystery_user_id,
          hostStep: r.host_step,
          unread: m.unread_count > 0,
          unreadCount: m.unread_count,
          pinned: Boolean(m.pinned),
          myMessageCount: blindCountByRoom.get(r.id) || 0,
          lastMessage: lastMsg
            ? {
                id: lastMsg.id,
                text: lastMsg.body,
                senderId: lastMsg.sender_id,
                createdAt: lastMsg.created_at
              }
            : null
        });
      }

      results.sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        const ta = a.lastMessage?.createdAt ? Date.parse(a.lastMessage.createdAt) : 0;
        const tb = b.lastMessage?.createdAt ? Date.parse(b.lastMessage.createdAt) : 0;
        return tb - ta;
      });
      return results;
    },

    async listMessages(roomId) {
      const { data } = await sb
        .from('tt_messages')
        .select('*')
        .eq('room_id', roomId)
        .order('created_at', { ascending: true });
      return (data || []).map((r) => ({
        id: r.id,
        roomId: r.room_id,
        senderId: r.sender_id,
        text: r.body,
        risk: r.risk_category
          ? { category: r.risk_category, severity: r.risk_severity, keyword: r.risk_keyword }
          : null,
        createdAt: r.created_at
      }));
    },

    async addMessage({ roomId, senderId, text, risk = null }) {
      const id = randomId('m-');
      const now = new Date().toISOString();
      await sb.from('tt_messages').insert({
        id,
        room_id: roomId,
        sender_id: senderId,
        body: text,
        risk_category: risk?.category || null,
        risk_severity: risk?.severity || null,
        risk_keyword: risk?.keyword || null,
        created_at: now
      });
      const { data: others } = await sb
        .from('tt_room_members')
        .select('user_id, unread_count')
        .eq('room_id', roomId)
        .neq('user_id', senderId);
      for (const o of others || []) {
        await sb
          .from('tt_room_members')
          .update({ unread_count: (o.unread_count || 0) + 1 })
          .eq('room_id', roomId)
          .eq('user_id', o.user_id);
      }
      return {
        id,
        roomId,
        senderId,
        text,
        risk: risk?.flagged ? { category: risk.category, severity: risk.severity, keyword: risk.keyword } : null,
        createdAt: now
      };
    },

    async markRoomRead(roomId, userId) {
      await sb.from('tt_room_members').update({ unread_count: 0 }).eq('room_id', roomId).eq('user_id', userId);
    },

    async clearRoomMessages(roomId) {
      await sb.from('tt_messages').delete().eq('room_id', roomId);
      await sb.from('tt_rooms').update({ host_step: 0 }).eq('id', roomId);
    },

    async setRoomPinned(roomId, userId, pinned) {
      if (pinned) {
        await sb.from('tt_room_members').update({ pinned: false }).eq('user_id', userId);
      }
      await sb.from('tt_room_members').update({ pinned }).eq('room_id', roomId).eq('user_id', userId);
    },

    async advanceBlindHostStep(roomId) {
      const { data } = await sb.from('tt_rooms').select('host_step').eq('id', roomId).maybeSingle();
      const next = (data?.host_step || 0) + 1;
      await sb.from('tt_rooms').update({ host_step: next }).eq('id', roomId);
      return next;
    },

    async countUserMessagesInRoom(roomId, userId) {
      const { count } = await sb
        .from('tt_messages')
        .select('id', { count: 'exact', head: true })
        .eq('room_id', roomId)
        .eq('sender_id', userId);
      return count || 0;
    }
  };
}
