import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword, randomId } from '../security/crypto.js';
import { ALL_SEED_PERSONAS, MALE_SEED_PERSONAS, SEED_PERSONAS } from '../seedData.js';

function safeJson(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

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
    referralCode: row.referral_code || `TT-${String(row.handle || 'USER').replace(/[^a-zA-Z0-9]/g, '').slice(0, 10).toUpperCase()}`,
    referredBy: row.referred_by || null,
    region: row.region,
    distance: row.distance || '2.5km',
    bio: row.bio || '',
    mood: row.mood || '차분한 심야 톤',
    purpose: row.purpose || '데이트',
    tags: safeJson(row.tags_json, []),
    interests: safeJson(row.interests_json, []),
    image: row.image_idx || 0,
    voiceDuration: row.voice_duration || null,
    voiceMood: row.voice_mood || '따뜻한 카페 톤',
    hello: row.hello_text || '안녕하세요! 반가워요.',
    helloTranslated: row.hello_translated || '',
    todayCaption: row.today_caption || '',
    aiReplies: safeJson(row.ai_replies_json, {}),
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

export function createSqliteRepo(dbPath = ':memory:') {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS tt_users (
      id TEXT PRIMARY KEY,
      handle TEXT NOT NULL UNIQUE,
      email TEXT,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      gender TEXT NOT NULL DEFAULT 'female',
      age INTEGER NOT NULL,
      birth_year INTEGER,
      country_code TEXT NOT NULL DEFAULT 'KR',
      preferred_language TEXT NOT NULL DEFAULT '한국어',
      timezone TEXT NOT NULL DEFAULT 'Asia/Seoul',
      membership_tier TEXT NOT NULL DEFAULT 'free',
      email_verified INTEGER NOT NULL DEFAULT 0,
      verification_code_hash TEXT,
      verification_expires_at TEXT,
      account_status TEXT NOT NULL DEFAULT 'active',
      terms_accepted_at TEXT,
      privacy_accepted_at TEXT,
      marketing_opt_in INTEGER NOT NULL DEFAULT 0,
      avatar_url TEXT,
      role TEXT NOT NULL DEFAULT 'member',
      pin_balance INTEGER NOT NULL DEFAULT 200,
      referral_code TEXT,
      referred_by TEXT,
      region TEXT NOT NULL,
      distance TEXT DEFAULT '2.5km',
      bio TEXT DEFAULT '',
      mood TEXT DEFAULT '차분한 심야 톤',
      purpose TEXT DEFAULT '데이트',
      tags_json TEXT NOT NULL DEFAULT '[]',
      interests_json TEXT NOT NULL DEFAULT '[]',
      image_idx INTEGER NOT NULL DEFAULT 0,
      voice_duration TEXT,
      voice_mood TEXT DEFAULT '따뜻한 카페 톤',
      hello_text TEXT DEFAULT '',
      hello_translated TEXT DEFAULT '',
      today_caption TEXT DEFAULT '',
      ai_replies_json TEXT NOT NULL DEFAULT '{}',
      is_persona INTEGER NOT NULL DEFAULT 0,
      online INTEGER NOT NULL DEFAULT 1,
      active_text TEXT DEFAULT '방금 접속',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tt_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES tt_users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      device_label TEXT NOT NULL DEFAULT 'Web Browser',
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tt_rooms (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL CHECK (type IN ('direct', 'blind')),
      mystery_user_id TEXT REFERENCES tt_users(id) ON DELETE SET NULL,
      host_step INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tt_room_members (
      room_id TEXT NOT NULL REFERENCES tt_rooms(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES tt_users(id) ON DELETE CASCADE,
      unread_count INTEGER NOT NULL DEFAULT 0,
      pinned INTEGER NOT NULL DEFAULT 0,
      joined_at TEXT NOT NULL,
      PRIMARY KEY (room_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS tt_messages (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL REFERENCES tt_rooms(id) ON DELETE CASCADE,
      sender_id TEXT NOT NULL REFERENCES tt_users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      risk_category TEXT,
      risk_severity TEXT,
      risk_keyword TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tt_likes (
      user_id TEXT NOT NULL REFERENCES tt_users(id) ON DELETE CASCADE,
      target_id TEXT NOT NULL REFERENCES tt_users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, target_id)
    );

    CREATE TABLE IF NOT EXISTS tt_blocks (
      blocker_id TEXT NOT NULL REFERENCES tt_users(id) ON DELETE CASCADE,
      blocked_id TEXT NOT NULL REFERENCES tt_users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (blocker_id, blocked_id)
    );

    CREATE TABLE IF NOT EXISTS tt_reports (
      id TEXT PRIMARY KEY,
      reporter_id TEXT NOT NULL REFERENCES tt_users(id) ON DELETE CASCADE,
      target_id TEXT NOT NULL REFERENCES tt_users(id) ON DELETE CASCADE,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tt_today_posts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES tt_users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tt_user_settings (
      user_id TEXT PRIMARY KEY REFERENCES tt_users(id) ON DELETE CASCADE,
      notifications INTEGER NOT NULL DEFAULT 1,
      voice INTEGER NOT NULL DEFAULT 1,
      is_public INTEGER NOT NULL DEFAULT 1,
      translate INTEGER NOT NULL DEFAULT 0,
      font TEXT NOT NULL DEFAULT '보통',
      translation_mode TEXT NOT NULL DEFAULT '자동',
      language TEXT NOT NULL DEFAULT '한국어',
      blind_nickname TEXT NOT NULL DEFAULT '가을같은편지'
    );

    CREATE TABLE IF NOT EXISTS tt_security_audit_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      event_type TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'info',
      meta_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tt_orders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES tt_users(id) ON DELETE CASCADE,
      provider TEXT NOT NULL DEFAULT 'sandbox',
      plan_code TEXT NOT NULL,
      amount INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'KRW',
      pins_granted INTEGER NOT NULL DEFAULT 0,
      tier_granted TEXT,
      status TEXT NOT NULL DEFAULT 'paid',
      external_ref TEXT,
      created_at TEXT NOT NULL
    );
  `);

  // Safe migration for pre-existing local sqlite files
  const alterStmts = [
    "ALTER TABLE tt_users ADD COLUMN gender TEXT NOT NULL DEFAULT 'female';",
    'ALTER TABLE tt_users ADD COLUMN email TEXT;',
    'ALTER TABLE tt_users ADD COLUMN birth_year INTEGER;',
    "ALTER TABLE tt_users ADD COLUMN country_code TEXT NOT NULL DEFAULT 'KR';",
    "ALTER TABLE tt_users ADD COLUMN preferred_language TEXT NOT NULL DEFAULT '한국어';",
    "ALTER TABLE tt_users ADD COLUMN timezone TEXT NOT NULL DEFAULT 'Asia/Seoul';",
    "ALTER TABLE tt_users ADD COLUMN membership_tier TEXT NOT NULL DEFAULT 'free';",
    'ALTER TABLE tt_users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0;',
    'ALTER TABLE tt_users ADD COLUMN verification_code_hash TEXT;',
    'ALTER TABLE tt_users ADD COLUMN verification_expires_at TEXT;',
    "ALTER TABLE tt_users ADD COLUMN account_status TEXT NOT NULL DEFAULT 'active';",
    'ALTER TABLE tt_users ADD COLUMN terms_accepted_at TEXT;',
    'ALTER TABLE tt_users ADD COLUMN privacy_accepted_at TEXT;',
    'ALTER TABLE tt_users ADD COLUMN marketing_opt_in INTEGER NOT NULL DEFAULT 0;',
    'ALTER TABLE tt_users ADD COLUMN avatar_url TEXT;',
    "ALTER TABLE tt_users ADD COLUMN role TEXT NOT NULL DEFAULT 'member';",
    'ALTER TABLE tt_users ADD COLUMN pin_balance INTEGER NOT NULL DEFAULT 200;',
    'ALTER TABLE tt_users ADD COLUMN referral_code TEXT;',
    'ALTER TABLE tt_users ADD COLUMN referred_by TEXT;',
    "ALTER TABLE tt_sessions ADD COLUMN device_label TEXT NOT NULL DEFAULT 'Web Browser';"
  ];
  for (const stmt of alterStmts) {
    try {
      db.exec(stmt);
    } catch {
      // column already exists
    }
  }

  function seedIfEmpty() {
    const now = new Date().toISOString();
    const personaPass = hashPassword(randomId('persona-lock-'));
    const insertUser = db.prepare(`
      INSERT OR IGNORE INTO tt_users (
        id, handle, password_hash, name, gender, age, region, distance, bio, mood, purpose,
        tags_json, interests_json, image_idx, voice_duration, voice_mood, hello_text,
        hello_translated, today_caption, ai_replies_json, is_persona, online, active_text, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertRoom = db.prepare(
      'INSERT OR IGNORE INTO tt_rooms (id, type, mystery_user_id, host_step, created_at) VALUES (?, ?, ?, ?, ?)'
    );
    const insertMember = db.prepare(
      'INSERT OR IGNORE INTO tt_room_members (room_id, user_id, unread_count, pinned, joined_at) VALUES (?, ?, ?, ?, ?)'
    );
    const insertMsg = db.prepare(
      'INSERT OR IGNORE INTO tt_messages (id, room_id, sender_id, body, risk_category, risk_severity, risk_keyword, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    const insertLike = db.prepare(
      'INSERT OR IGNORE INTO tt_likes (user_id, target_id, created_at) VALUES (?, ?, ?)'
    );

    const hasFemaleDemo = db.prepare("SELECT 1 FROM tt_users WHERE id = 'u-female'").get();
    if (hasFemaleDemo) return;

    for (const p of ALL_SEED_PERSONAS) {
      insertUser.run(
        p.id,
        p.handle,
        personaPass,
        p.name,
        p.gender || 'female',
        p.age,
        p.region,
        p.distance,
        p.bio,
        p.mood,
        p.purpose,
        JSON.stringify(p.tags),
        JSON.stringify(p.interests),
        p.imageIdx,
        p.voiceDuration,
        p.voiceMood,
        p.helloText,
        p.helloTranslated,
        p.todayCaption,
        JSON.stringify(p.aiReplies),
        1,
        p.online ? 1 : 0,
        p.activeText,
        now
      );
    }

    // Male Demo Account: talktalk_so / demo1234!
    const demoId = 'u-demo';
    insertUser.run(
      demoId,
      'talktalk_so',
      hashPassword('demo1234!'),
      '민준',
      'male',
      29,
      '서울특별시 성동구',
      '1.2km',
      '늦은 밤 LP 음악과 따뜻한 대화 한 잔을 좋아해요.',
      '차분한 심야 톤',
      '데이트',
      JSON.stringify(['한국어', '음악']),
      JSON.stringify(['카페투어', 'LP음악', '전시회']),
      11,
      '0:14',
      '차분한 심야 톤',
      '안녕하세요! 오늘 하루는 어떠셨나요?',
      '',
      '',
      JSON.stringify({}),
      0,
      1,
      '방금 접속',
      now
    );
    db.prepare("UPDATE tt_users SET gender = 'male', role = 'admin', pin_balance = 4928, referral_code = 'TT-MINJUN', image_idx = CASE WHEN image_idx = 0 THEN 11 ELSE image_idx END WHERE id = 'u-demo'").run();
    db.prepare('INSERT OR IGNORE INTO tt_user_settings (user_id, translate) VALUES (?, 1)').run(demoId);

    // Female Demo Account: talktalk_her / demo1234!
    const femaleDemoId = 'u-female';
    insertUser.run(
      femaleDemoId,
      'talktalk_her',
      hashPassword('demo1234!'),
      '서아',
      'female',
      27,
      '서울특별시 용산구',
      '1.4km',
      '전시회와 따뜻한 카페 대화를 좋아해요. 매너 있고 편안한 대화를 기다려요 🌷',
      '포근한 오후 톤',
      '데이트',
      JSON.stringify(['한국어', '영어']),
      JSON.stringify(['카페투어', '전시회', '플라워']),
      5,
      '0:13',
      '포근한 오후 톤',
      '안녕하세요! 편하게 대화 나눠요 🌷',
      '',
      '',
      JSON.stringify({}),
      0,
      1,
      '방금 접속',
      now
    );
    db.prepare("UPDATE tt_users SET role = 'admin', pin_balance = 4928, referral_code = 'TT-SEOA' WHERE id = 'u-female'").run();
    db.prepare('INSERT OR IGNORE INTO tt_user_settings (user_id, translate, blind_nickname) VALUES (?, 1, ?)').run(
      femaleDemoId,
      '달빛편지'
    );

    // Seed default likes for Male & Female demo accounts
    for (const target of ['u-female', 'p-2', 'p-4', 'p-9', 'p-10']) {
      insertLike.run(demoId, target, now);
    }
    for (const target of ['u-demo', 'm-1', 'm-3', 'm-4']) {
      insertLike.run(femaleDemoId, target, now);
    }

    // Shared Mutual Verification Room between Male (u-demo) & Female (u-female)
    const mutualRoomId = 'r-mutual-demo';
    insertRoom.run(mutualRoomId, 'direct', null, 0, now);
    insertMember.run(mutualRoomId, demoId, 1, 1, now);
    insertMember.run(mutualRoomId, femaleDemoId, 1, 1, now);
    insertMsg.run(
      'm-seed-mutual-0',
      mutualRoomId,
      femaleDemoId,
      '안녕하세요 민준님! 여기서 남성·여성 양쪽 화면 실시간 대화와 AI 자동번역을 서로 검증해 볼 수 있어요 ✨',
      null,
      null,
      null,
      now
    );

    // Male demo starter rooms with female personas
    for (let i = 0; i < 6; i++) {
      const p = SEED_PERSONAS[i];
      const roomId = `r-demo-${p.id}`;
      insertRoom.run(roomId, 'direct', null, 0, now);
      insertMember.run(roomId, demoId, i === 0 || i === 2 ? 1 : 0, 0, now);
      insertMember.run(roomId, p.id, 0, 0, now);
      insertMsg.run(`m-seed-${i}`, roomId, p.id, p.helloText, null, null, null, now);
    }

    // Female demo starter rooms with male personas (domestic + global JP/VN/US)
    for (let i = 0; i < 5; i++) {
      const m = MALE_SEED_PERSONAS[i];
      const roomId = `r-female-${m.id}`;
      insertRoom.run(roomId, 'direct', null, 0, now);
      insertMember.run(roomId, femaleDemoId, i === 0 || i === 2 ? 1 : 0, 0, now);
      insertMember.run(roomId, m.id, 0, 0, now);
      insertMsg.run(`m-seed-f-${i}`, roomId, m.id, m.helloText, null, null, null, now);
    }
  }

  seedIfEmpty();

  return {
    engineType: 'sqlite',
    close() {
      db.close();
    },

    async logAudit({ userId = null, eventType, severity = 'info', meta = {} }) {
      db.prepare(
        'INSERT INTO tt_security_audit_logs (id, user_id, event_type, severity, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(randomId('aud-'), userId, eventType, severity, JSON.stringify(meta), new Date().toISOString());
    },

    async getAuditLogs(limit = 50) {
      return db
        .prepare('SELECT * FROM tt_security_audit_logs ORDER BY created_at DESC LIMIT ?')
        .all(limit)
        .map((r) => ({ ...r, meta: safeJson(r.meta_json, {}) }));
    },

    async findUserByHandle(handle) {
      const row = db
        .prepare("SELECT * FROM tt_users WHERE LOWER(handle) = LOWER(?) AND account_status != 'deleted'")
        .get(handle);
      if (!row) return null;
      return { ...mapUser(row), passwordHash: row.password_hash };
    },

    async findUserByEmail(email) {
      if (!email) return null;
      const row = db
        .prepare("SELECT * FROM tt_users WHERE LOWER(email) = LOWER(?) AND account_status != 'deleted'")
        .get(email);
      if (!row) return null;
      return { ...mapUser(row), passwordHash: row.password_hash };
    },

    async findUserByIdentifier(identifier) {
      const row = db
        .prepare(
          "SELECT * FROM tt_users WHERE (LOWER(handle) = LOWER(?) OR LOWER(email) = LOWER(?)) AND account_status != 'deleted' LIMIT 1"
        )
        .get(identifier, identifier);
      if (!row) return null;
      return { ...mapUser(row), passwordHash: row.password_hash };
    },

    async findUserById(id) {
      const row = db.prepare('SELECT * FROM tt_users WHERE id = ?').get(id);
      return mapUser(row);
    },

    async findUsersByIds(ids = []) {
      const unique = [...new Set((ids || []).filter(Boolean))];
      if (!unique.length) return [];
      const placeholders = unique.map(() => '?').join(',');
      const rows = db.prepare(`SELECT * FROM tt_users WHERE id IN (${placeholders})`).all(...unique);
      return rows.map(mapUser);
    },

    async findUserWithPasswordById(id) {
      const row = db.prepare('SELECT * FROM tt_users WHERE id = ?').get(id);
      if (!row) return null;
      return { ...mapUser(row), passwordHash: row.password_hash };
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
      const id = randomId('u-');
      const now = new Date().toISOString();
      const imageIdx = gender === 'female' ? 5 : 11;
      db.prepare(`
        INSERT INTO tt_users (
          id, handle, email, password_hash, name, gender, age, birth_year,
          country_code, preferred_language, timezone, membership_tier, email_verified,
          account_status, terms_accepted_at, privacy_accepted_at, marketing_opt_in,
          region, bio, mood, image_idx, is_persona, online, active_text, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'free', 0, 'active', ?, ?, ?, ?, ?, ?, ?, 0, 1, '방금 접속', ?)
      `).run(
        id,
        handle,
        email || null,
        passwordHash,
        name || handle,
        gender,
        age,
        birthYear,
        countryCode,
        preferredLanguage,
        timezone,
        termsAcceptedAt || now,
        privacyAcceptedAt || now,
        marketingOptIn ? 1 : 0,
        region,
        bio,
        mood,
        imageIdx,
        now
      );
      db.prepare('INSERT INTO tt_user_settings (user_id, translate, language) VALUES (?, 1, ?)').run(
        id,
        preferredLanguage
      );

      // Seed 2 starter welcome rooms with opposite-gender personas
      const starterPersonas = (gender === 'female' ? MALE_SEED_PERSONAS : SEED_PERSONAS).slice(0, 2);
      for (const p of starterPersonas) {
        const roomId = randomId('r-');
        db.prepare('INSERT INTO tt_rooms (id, type, mystery_user_id, host_step, created_at) VALUES (?, ?, NULL, 0, ?)').run(roomId, 'direct', now);
        db.prepare('INSERT INTO tt_room_members (room_id, user_id, unread_count, pinned, joined_at) VALUES (?, ?, 1, 0, ?)').run(roomId, id, now);
        db.prepare('INSERT INTO tt_room_members (room_id, user_id, unread_count, pinned, joined_at) VALUES (?, ?, 0, 0, ?)').run(roomId, p.id, now);
        db.prepare('INSERT INTO tt_messages (id, room_id, sender_id, body, created_at) VALUES (?, ?, ?, ?, ?)').run(randomId('m-'), roomId, p.id, p.helloText, now);
      }
      return this.findUserById(id);
    },

    async updateUserProfile(userId, { name, age, region, bio, mood, gender, countryCode, timezone, email }) {
      const current = await this.findUserById(userId);
      const emailChanged = email !== undefined && email !== (current?.email || '');
      db.prepare(
        `UPDATE tt_users
         SET name = ?, age = ?, region = ?, bio = ?,
             mood = COALESCE(?, mood),
             gender = COALESCE(?, gender),
             country_code = COALESCE(?, country_code),
             timezone = COALESCE(?, timezone),
             email = CASE WHEN ? IS NOT NULL THEN NULLIF(?, '') ELSE email END,
             email_verified = CASE WHEN ? = 1 THEN 0 ELSE email_verified END
         WHERE id = ?`
      ).run(
        name,
        age,
        region,
        bio,
        mood ?? null,
        gender ?? null,
        countryCode ?? null,
        timezone ?? null,
        email !== undefined ? email : null,
        email !== undefined ? email : null,
        emailChanged ? 1 : 0,
        userId
      );
      return this.findUserById(userId);
    },

    async setEmailVerificationCode(userId, codeHash, expiresAt) {
      db.prepare(
        'UPDATE tt_users SET verification_code_hash = ?, verification_expires_at = ? WHERE id = ?'
      ).run(codeHash, expiresAt, userId);
    },

    async verifyEmailCode(userId, codeHash) {
      const row = db
        .prepare('SELECT verification_code_hash, verification_expires_at FROM tt_users WHERE id = ?')
        .get(userId);
      if (!row || !row.verification_code_hash) return { ok: false, reason: 'NO_CODE' };
      if (new Date(row.verification_expires_at).getTime() < Date.now()) {
        return { ok: false, reason: 'EXPIRED' };
      }
      if (row.verification_code_hash !== codeHash) return { ok: false, reason: 'MISMATCH' };
      db.prepare(
        'UPDATE tt_users SET email_verified = 1, verification_code_hash = NULL, verification_expires_at = NULL WHERE id = ?'
      ).run(userId);
      return { ok: true, user: await this.findUserById(userId) };
    },

    async updatePasswordHash(userId, passwordHash) {
      db.prepare('UPDATE tt_users SET password_hash = ? WHERE id = ?').run(passwordHash, userId);
    },

    async setAccountStatus(userId, status) {
      const now = new Date().toISOString();
      if (status === 'deleted') {
        const anonHandle = `deleted_${userId.slice(-8)}_${Date.now().toString(36)}`;
        db.prepare(
          `UPDATE tt_users
           SET account_status = 'deleted', handle = ?, email = NULL, name = '탈퇴한 회원',
               bio = '', online = 0, email_verified = 0, verification_code_hash = NULL
           WHERE id = ?`
        ).run(anonHandle, userId);
        db.prepare('UPDATE tt_sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(now, userId);
      } else {
        db.prepare('UPDATE tt_users SET account_status = ?, online = ? WHERE id = ?').run(
          status,
          status === 'active' ? 1 : 0,
          userId
        );
        if (status === 'dormant') {
          db.prepare('UPDATE tt_sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(now, userId);
        }
      }
      return this.findUserById(userId);
    },

    async createSession({ userId, tokenHash, expiresAt, deviceLabel = 'Web Browser' }) {
      const id = randomId('s-');
      db.prepare(
        'INSERT INTO tt_sessions (id, user_id, token_hash, device_label, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(id, userId, tokenHash, deviceLabel, expiresAt, new Date().toISOString());
      return id;
    },

    async listActiveSessions(userId) {
      const nowIso = new Date().toISOString();
      return db
        .prepare(
          'SELECT id, token_hash, device_label, expires_at, created_at FROM tt_sessions WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ? ORDER BY created_at DESC'
        )
        .all(userId, nowIso)
        .map((r) => ({
          id: r.id,
          tokenHash: r.token_hash,
          deviceLabel: r.device_label || 'Web Browser',
          expiresAt: r.expires_at,
          createdAt: r.created_at
        }));
    },

    async revokeSessionById(userId, sessionId) {
      db.prepare('UPDATE tt_sessions SET revoked_at = ? WHERE id = ? AND user_id = ?').run(
        new Date().toISOString(),
        sessionId,
        userId
      );
    },

    async revokeOtherSessions(userId, keepTokenHash) {
      db.prepare(
        'UPDATE tt_sessions SET revoked_at = ? WHERE user_id = ? AND token_hash != ? AND revoked_at IS NULL'
      ).run(new Date().toISOString(), userId, keepTokenHash);
    },

    async updateAvatarUrl(userId, avatarUrl) {
      db.prepare('UPDATE tt_users SET avatar_url = ? WHERE id = ?').run(avatarUrl, userId);
      return this.findUserById(userId);
    },

    async applyReferralBonus(newUserId, referralCode) {
      if (!referralCode) return null;
      const code = String(referralCode).trim().toUpperCase();
      const inviter = db
        .prepare("SELECT id, pin_balance FROM tt_users WHERE UPPER(referral_code) = ? AND id != ? AND account_status = 'active'")
        .get(code, newUserId);
      if (!inviter) return null;
      db.prepare('UPDATE tt_users SET pin_balance = COALESCE(pin_balance, 200) + 500 WHERE id = ?').run(inviter.id);
      db.prepare('UPDATE tt_users SET pin_balance = COALESCE(pin_balance, 200) + 500, referred_by = ? WHERE id = ?').run(
        inviter.id,
        newUserId
      );
      return { inviterId: inviter.id, bonusPins: 500 };
    },

    async countReferrals(userId) {
      const row = db.prepare('SELECT COUNT(*) AS c FROM tt_users WHERE referred_by = ?').get(userId);
      return row?.c || 0;
    },

    async createOrderAndGrant({ userId, provider = 'sandbox', planCode, amount, currency = 'KRW', pinsGranted = 0, tierGranted = null, externalRef = null }) {
      const id = randomId('ord-');
      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO tt_orders (id, user_id, provider, plan_code, amount, currency, pins_granted, tier_granted, status, external_ref, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'paid', ?, ?)`
      ).run(id, userId, provider, planCode, amount, currency, pinsGranted, tierGranted, externalRef, now);
      if (pinsGranted > 0) {
        db.prepare('UPDATE tt_users SET pin_balance = COALESCE(pin_balance, 200) + ? WHERE id = ?').run(pinsGranted, userId);
      }
      if (tierGranted) {
        db.prepare('UPDATE tt_users SET membership_tier = ? WHERE id = ?').run(tierGranted, userId);
      }
      const user = await this.findUserById(userId);
      return {
        order: { id, userId, provider, planCode, amount, currency, pinsGranted, tierGranted, status: 'paid', externalRef, createdAt: now },
        user
      };
    },

    async listUserOrders(userId) {
      return db
        .prepare('SELECT * FROM tt_orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 20')
        .all(userId)
        .map((r) => ({
          id: r.id,
          provider: r.provider,
          planCode: r.plan_code,
          amount: r.amount,
          currency: r.currency,
          pinsGranted: r.pins_granted,
          tierGranted: r.tier_granted,
          status: r.status,
          createdAt: r.created_at
        }));
    },

    async getAdminOverview() {
      const users = db.prepare('SELECT * FROM tt_users ORDER BY created_at DESC LIMIT 50').all().map(mapUser);
      const counts = {
        totalUsers: db.prepare('SELECT COUNT(*) AS c FROM tt_users').get().c,
        realUsers: db.prepare('SELECT COUNT(*) AS c FROM tt_users WHERE is_persona = 0').get().c,
        verifiedUsers: db.prepare('SELECT COUNT(*) AS c FROM tt_users WHERE email_verified = 1').get().c,
        dormantOrDeleted: db.prepare("SELECT COUNT(*) AS c FROM tt_users WHERE account_status != 'active'").get().c,
        totalRooms: db.prepare('SELECT COUNT(*) AS c FROM tt_rooms').get().c,
        totalMessages: db.prepare('SELECT COUNT(*) AS c FROM tt_messages').get().c,
        flaggedMessages: db.prepare('SELECT COUNT(*) AS c FROM tt_messages WHERE risk_category IS NOT NULL').get().c,
        totalReports: db.prepare('SELECT COUNT(*) AS c FROM tt_reports').get().c,
        totalOrders: db.prepare('SELECT COUNT(*) AS c FROM tt_orders').get().c
      };
      const reports = db
        .prepare(
          `SELECT r.*, u1.name AS reporter_name, u2.name AS target_name
           FROM tt_reports r
           LEFT JOIN tt_users u1 ON u1.id = r.reporter_id
           LEFT JOIN tt_users u2 ON u2.id = r.target_id
           ORDER BY r.created_at DESC LIMIT 20`
        )
        .all()
        .map((r) => ({
          id: r.id,
          reporterId: r.reporter_id,
          reporterName: r.reporter_name || r.reporter_id,
          targetId: r.target_id,
          targetName: r.target_name || r.target_id,
          reason: r.reason,
          createdAt: r.created_at
        }));
      const auditLogs = await this.getAuditLogs(25);
      return { counts, users, reports, auditLogs };
    },

    async moderateUser(targetUserId, action) {
      if (action === 'suspend') return this.setAccountStatus(targetUserId, 'dormant');
      if (action === 'restore') return this.setAccountStatus(targetUserId, 'active');
      if (action === 'grant_lounge_plus') {
        db.prepare("UPDATE tt_users SET membership_tier = 'lounge_plus' WHERE id = ?").run(targetUserId);
      } else if (action === 'grant_vip') {
        db.prepare("UPDATE tt_users SET membership_tier = 'vip' WHERE id = ?").run(targetUserId);
      } else if (action === 'verify_email') {
        db.prepare('UPDATE tt_users SET email_verified = 1 WHERE id = ?').run(targetUserId);
      }
      return this.findUserById(targetUserId);
    },

    async findActiveSessionByTokenHash(tokenHash) {
      const row = db
        .prepare('SELECT * FROM tt_sessions WHERE token_hash = ? AND revoked_at IS NULL')
        .get(tokenHash);
      if (!row) return null;
      if (new Date(row.expires_at).getTime() < Date.now()) return null;
      return row;
    },

    async revokeSessionByTokenHash(tokenHash) {
      db.prepare('UPDATE tt_sessions SET revoked_at = ? WHERE token_hash = ?').run(
        new Date().toISOString(),
        tokenHash
      );
    },

    async getSettings(userId) {
      const row = db.prepare('SELECT * FROM tt_user_settings WHERE user_id = ?').get(userId);
      return mapSettings(row);
    },

    async updateSettings(userId, patch) {
      const current = await this.getSettings(userId);
      const next = { ...current, ...patch };
      db.prepare(`
        INSERT INTO tt_user_settings (user_id, notifications, voice, is_public, translate, font, translation_mode, language, blind_nickname)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET
          notifications = excluded.notifications,
          voice = excluded.voice,
          is_public = excluded.is_public,
          translate = excluded.translate,
          font = excluded.font,
          translation_mode = excluded.translation_mode,
          language = excluded.language,
          blind_nickname = excluded.blind_nickname
      `).run(
        userId,
        next.notifications ? 1 : 0,
        next.voice ? 1 : 0,
        next.public ? 1 : 0,
        next.translate ? 1 : 0,
        next.font,
        next.translation,
        next.language,
        next.blindNickname
      );
      return next;
    },

    async listBlockedIds(userId) {
      return db
        .prepare('SELECT blocked_id FROM tt_blocks WHERE blocker_id = ?')
        .all(userId)
        .map((r) => r.blocked_id);
    },

    async isBlockedEitherWay(userA, userB) {
      const row = db
        .prepare(
          'SELECT 1 FROM tt_blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?) LIMIT 1'
        )
        .get(userA, userB, userB, userA);
      return Boolean(row);
    },

    async blockUser(blockerId, blockedId) {
      db.prepare(
        'INSERT OR IGNORE INTO tt_blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, ?)'
      ).run(blockerId, blockedId, new Date().toISOString());
    },

    async unblockUser(blockerId, blockedId) {
      db.prepare('DELETE FROM tt_blocks WHERE blocker_id = ? AND blocked_id = ?').run(
        blockerId,
        blockedId
      );
    },

    async listLikeIds(userId) {
      return db
        .prepare('SELECT target_id FROM tt_likes WHERE user_id = ?')
        .all(userId)
        .map((r) => r.target_id);
    },

    async toggleLike(userId, targetId) {
      const exists = db
        .prepare('SELECT 1 FROM tt_likes WHERE user_id = ? AND target_id = ?')
        .get(userId, targetId);
      if (exists) {
        db.prepare('DELETE FROM tt_likes WHERE user_id = ? AND target_id = ?').run(userId, targetId);
        return false;
      }
      db.prepare('INSERT INTO tt_likes (user_id, target_id, created_at) VALUES (?, ?, ?)').run(
        userId,
        targetId,
        new Date().toISOString()
      );
      return true;
    },

    async createReport({ reporterId, targetId, reason }) {
      const id = randomId('rep-');
      db.prepare(
        'INSERT INTO tt_reports (id, reporter_id, target_id, reason, created_at) VALUES (?, ?, ?, ?, ?)'
      ).run(id, reporterId, targetId, reason, new Date().toISOString());
      return id;
    },

    async listDiscoveryUsers(viewerId) {
      const viewer = await this.findUserById(viewerId);
      const targetGender = viewer?.gender === 'female' ? 'male' : 'female';
      const rows = db
        .prepare(`
          SELECT * FROM tt_users
          WHERE id != ?
            AND gender = ?
            AND account_status = 'active'
            AND id NOT IN (SELECT blocked_id FROM tt_blocks WHERE blocker_id = ?)
            AND id NOT IN (SELECT blocker_id FROM tt_blocks WHERE blocked_id = ?)
          ORDER BY is_persona DESC, created_at ASC
        `)
        .all(viewerId, targetGender, viewerId, viewerId);
      return rows.map(mapUser);
    },

    async listTodayPosts(viewerId) {
      const rows = db
        .prepare(`
          SELECT p.id, p.user_id, p.body, p.created_at, u.name, u.region, u.image_idx
          FROM tt_today_posts p
          JOIN tt_users u ON u.id = p.user_id
          WHERE p.user_id NOT IN (SELECT blocked_id FROM tt_blocks WHERE blocker_id = ?)
            AND p.user_id NOT IN (SELECT blocker_id FROM tt_blocks WHERE blocked_id = ?)
          ORDER BY p.created_at DESC
          LIMIT 30
        `)
        .all(viewerId, viewerId);
      return rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        authorName: r.name,
        region: r.region,
        image: r.image_idx,
        text: r.body,
        createdAt: r.created_at
      }));
    },

    async createTodayPost(userId, body) {
      const id = randomId('tp-');
      const now = new Date().toISOString();
      db.prepare('INSERT INTO tt_today_posts (id, user_id, body, created_at) VALUES (?, ?, ?, ?)').run(
        id,
        userId,
        body,
        now
      );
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
      const existing = db
        .prepare(`
          SELECT r.id FROM tt_rooms r
          JOIN tt_room_members m1 ON m1.room_id = r.id AND m1.user_id = ?
          JOIN tt_room_members m2 ON m2.room_id = r.id AND m2.user_id = ?
          WHERE r.type = 'direct'
          LIMIT 1
        `)
        .get(userA, userB);
      if (existing) return existing.id;

      const roomId = randomId('r-');
      const now = new Date().toISOString();
      db.prepare('INSERT INTO tt_rooms (id, type, mystery_user_id, host_step, created_at) VALUES (?, ?, NULL, 0, ?)').run(
        roomId,
        'direct',
        now
      );
      db.prepare('INSERT INTO tt_room_members (room_id, user_id, unread_count, pinned, joined_at) VALUES (?, ?, 0, 0, ?)').run(
        roomId,
        userA,
        now
      );
      db.prepare('INSERT INTO tt_room_members (room_id, user_id, unread_count, pinned, joined_at) VALUES (?, ?, 0, 0, ?)').run(
        roomId,
        userB,
        now
      );
      return roomId;
    },

    async getOrCreateBlindRoom(userId) {
      const existing = db
        .prepare(`
          SELECT r.id FROM tt_rooms r
          JOIN tt_room_members m ON m.room_id = r.id AND m.user_id = ?
          WHERE r.type = 'blind'
          LIMIT 1
        `)
        .get(userId);
      if (existing) return existing.id;

      // Pick a mystery persona not blocked by user (prefer p-5 은하당)
      const candidates = await this.listDiscoveryUsers(userId);
      const mystery = candidates.find((c) => c.id === 'p-5') || candidates[0];
      const roomId = randomId('rb-');
      const now = new Date().toISOString();
      db.prepare(
        'INSERT INTO tt_rooms (id, type, mystery_user_id, host_step, created_at) VALUES (?, ?, ?, 0, ?)'
      ).run(roomId, 'blind', mystery?.id || null, now);
      db.prepare(
        'INSERT INTO tt_room_members (room_id, user_id, unread_count, pinned, joined_at) VALUES (?, ?, 0, 0, ?)'
      ).run(roomId, userId, now);
      if (mystery) {
        db.prepare(
          'INSERT INTO tt_room_members (room_id, user_id, unread_count, pinned, joined_at) VALUES (?, ?, 0, 0, ?)'
        ).run(roomId, mystery.id, now);
        db.prepare(
          'INSERT INTO tt_messages (id, room_id, sender_id, body, created_at) VALUES (?, ?, ?, ?, ?)'
        ).run(
          randomId('m-'),
          roomId,
          mystery.id,
          '안녕하세요! AI 살롱 호스트가 연결해 준 익명의 상대예요. 편하게 첫 질문부터 골라볼까요? 🌙',
          now
        );
      }
      return roomId;
    },

    async getRoomForMember(roomId, userId) {
      const row = db
        .prepare(`
          SELECT r.*, m.unread_count, m.pinned
          FROM tt_rooms r
          JOIN tt_room_members m ON m.room_id = r.id AND m.user_id = ?
          WHERE r.id = ?
        `)
        .get(userId, roomId);
      if (!row) return null;
      const members = db
        .prepare('SELECT user_id FROM tt_room_members WHERE room_id = ?')
        .all(roomId)
        .map((m) => m.user_id);
      return {
        id: row.id,
        type: row.type,
        mysteryUserId: row.mystery_user_id,
        hostStep: row.host_step,
        unreadCount: row.unread_count,
        pinned: Boolean(row.pinned),
        memberIds: members,
        createdAt: row.created_at
      };
    },

    async listRoomsForUser(userId) {
      const rows = db
        .prepare(`
          SELECT r.*, m.unread_count, m.pinned
          FROM tt_rooms r
          JOIN tt_room_members m ON m.room_id = r.id AND m.user_id = ?
          ORDER BY m.pinned DESC, r.created_at DESC
        `)
        .all(userId);

      const results = [];
      for (const row of rows) {
        const members = db
          .prepare('SELECT user_id FROM tt_room_members WHERE room_id = ?')
          .all(row.id)
          .map((m) => m.user_id);
        const otherId = members.find((id) => id !== userId) || row.mystery_user_id;
        if (otherId && (await this.isBlockedEitherWay(userId, otherId))) {
          continue;
        }
        const lastMsg = db
          .prepare('SELECT * FROM tt_messages WHERE room_id = ? ORDER BY created_at DESC LIMIT 1')
          .get(row.id);
        const myMsgCount = db
          .prepare('SELECT COUNT(*) AS c FROM tt_messages WHERE room_id = ? AND sender_id = ?')
          .get(row.id, userId).c;

        results.push({
          id: row.id,
          type: row.type,
          otherId,
          mysteryUserId: row.mystery_user_id,
          hostStep: row.host_step,
          unread: row.unread_count > 0,
          unreadCount: row.unread_count,
          pinned: Boolean(row.pinned),
          myMessageCount: myMsgCount,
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
      return results;
    },

    async listMessages(roomId) {
      return db
        .prepare('SELECT * FROM tt_messages WHERE room_id = ? ORDER BY created_at ASC')
        .all(roomId)
        .map((r) => ({
          id: r.id,
          roomId: r.room_id,
          senderId: r.sender_id,
          text: r.body,
          risk: r.risk_category
            ? {
                category: r.risk_category,
                severity: r.risk_severity,
                keyword: r.risk_keyword
              }
            : null,
          createdAt: r.created_at
        }));
    },

    async addMessage({ roomId, senderId, text, risk = null }) {
      const id = randomId('m-');
      const now = new Date().toISOString();
      db.prepare(
        'INSERT INTO tt_messages (id, room_id, sender_id, body, risk_category, risk_severity, risk_keyword, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(
        id,
        roomId,
        senderId,
        text,
        risk?.category || null,
        risk?.severity || null,
        risk?.keyword || null,
        now
      );
      db.prepare(
        'UPDATE tt_room_members SET unread_count = unread_count + 1 WHERE room_id = ? AND user_id != ?'
      ).run(roomId, senderId);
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
      db.prepare('UPDATE tt_room_members SET unread_count = 0 WHERE room_id = ? AND user_id = ?').run(
        roomId,
        userId
      );
    },

    async clearRoomMessages(roomId) {
      db.prepare('DELETE FROM tt_messages WHERE room_id = ?').run(roomId);
      db.prepare('UPDATE tt_rooms SET host_step = 0 WHERE id = ?').run(roomId);
    },

    async setRoomPinned(roomId, userId, pinned) {
      if (pinned) {
        db.prepare('UPDATE tt_room_members SET pinned = 0 WHERE user_id = ?').run(userId);
      }
      db.prepare('UPDATE tt_room_members SET pinned = ? WHERE room_id = ? AND user_id = ?').run(
        pinned ? 1 : 0,
        roomId,
        userId
      );
    },

    async advanceBlindHostStep(roomId) {
      db.prepare('UPDATE tt_rooms SET host_step = host_step + 1 WHERE id = ?').run(roomId);
      return db.prepare('SELECT host_step FROM tt_rooms WHERE id = ?').get(roomId)?.host_step ?? 0;
    },

    async countUserMessagesInRoom(roomId, userId) {
      return db
        .prepare('SELECT COUNT(*) AS c FROM tt_messages WHERE room_id = ? AND sender_id = ?')
        .get(roomId, userId).c;
    }
  };
}
