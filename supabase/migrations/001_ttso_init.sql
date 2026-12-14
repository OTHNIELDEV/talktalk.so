-- talktalk.so (tt.so) PostgreSQL Schema & Security RLS Policies for Supabase
-- Run via Supabase SQL Editor or `supabase db push`

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Users (Members & Curated Virtual Personas)
CREATE TABLE IF NOT EXISTS public.tt_users (
  id TEXT PRIMARY KEY,
  handle TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  age INTEGER NOT NULL CHECK (age >= 19 AND age <= 100),
  region TEXT NOT NULL,
  distance TEXT DEFAULT '2.5km',
  bio TEXT DEFAULT '',
  mood TEXT DEFAULT '차분한 심야 톤',
  purpose TEXT DEFAULT '데이트',
  tags_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  interests_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  image_idx INTEGER NOT NULL DEFAULT 0,
  voice_duration TEXT,
  voice_mood TEXT DEFAULT '따뜻한 카페 톤',
  hello_text TEXT DEFAULT '안녕하세요! 반가워요.',
  hello_translated TEXT DEFAULT '',
  today_caption TEXT DEFAULT '',
  ai_replies_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_persona BOOLEAN NOT NULL DEFAULT FALSE,
  online BOOLEAN NOT NULL DEFAULT TRUE,
  active_text TEXT DEFAULT '방금 접속',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Revocable Sessions
CREATE TABLE IF NOT EXISTS public.tt_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.tt_users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_tt_sessions_user ON public.tt_sessions(user_id);

-- 3. Chat Rooms (direct | blind)
CREATE TABLE IF NOT EXISTS public.tt_rooms (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('direct', 'blind')),
  mystery_user_id TEXT REFERENCES public.tt_users(id) ON DELETE SET NULL,
  host_step INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Room Membership (IDOR Authorization Source of Truth)
CREATE TABLE IF NOT EXISTS public.tt_room_members (
  room_id TEXT NOT NULL REFERENCES public.tt_rooms(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.tt_users(id) ON DELETE CASCADE,
  unread_count INTEGER NOT NULL DEFAULT 0,
  pinned BOOLEAN NOT NULL DEFAULT FALSE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (room_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_tt_room_members_user ON public.tt_room_members(user_id);

-- 5. Messages (with Server-side AI Trust Shield Risk Metadata)
CREATE TABLE IF NOT EXISTS public.tt_messages (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL REFERENCES public.tt_rooms(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL REFERENCES public.tt_users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (char_length(body) <= 2000),
  risk_category TEXT,
  risk_severity TEXT,
  risk_keyword TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_tt_messages_room_time ON public.tt_messages(room_id, created_at);

-- 6. Likes
CREATE TABLE IF NOT EXISTS public.tt_likes (
  user_id TEXT NOT NULL REFERENCES public.tt_users(id) ON DELETE CASCADE,
  target_id TEXT NOT NULL REFERENCES public.tt_users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, target_id)
);

-- 7. Bidirectional Blocks
CREATE TABLE IF NOT EXISTS public.tt_blocks (
  blocker_id TEXT NOT NULL REFERENCES public.tt_users(id) ON DELETE CASCADE,
  blocked_id TEXT NOT NULL REFERENCES public.tt_users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (blocker_id, blocked_id)
);

-- 8. Abuse Reports
CREATE TABLE IF NOT EXISTS public.tt_reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT NOT NULL REFERENCES public.tt_users(id) ON DELETE CASCADE,
  target_id TEXT NOT NULL REFERENCES public.tt_users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Today Journal Posts
CREATE TABLE IF NOT EXISTS public.tt_today_posts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.tt_users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (char_length(body) <= 300),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_tt_today_posts_time ON public.tt_today_posts(created_at DESC);

-- 10. User Settings
CREATE TABLE IF NOT EXISTS public.tt_user_settings (
  user_id TEXT PRIMARY KEY REFERENCES public.tt_users(id) ON DELETE CASCADE,
  notifications BOOLEAN NOT NULL DEFAULT TRUE,
  voice BOOLEAN NOT NULL DEFAULT TRUE,
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  translate BOOLEAN NOT NULL DEFAULT FALSE,
  font TEXT NOT NULL DEFAULT '보통',
  translation_mode TEXT NOT NULL DEFAULT '자동',
  language TEXT NOT NULL DEFAULT '한국어',
  blind_nickname TEXT NOT NULL DEFAULT '가을같은편지'
);

-- 11. Security Audit Logs (No raw PII stored)
CREATE TABLE IF NOT EXISTS public.tt_security_audit_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  event_type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info',
  meta_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_tt_audit_time ON public.tt_security_audit_logs(created_at DESC);

-- ============================================================
-- Row-Level Security (Strict Defense-in-Depth)
-- All direct anon/public access is denied by default.
-- Authenticated requests pass through hardened server API (service_role).
-- ============================================================
ALTER TABLE public.tt_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tt_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tt_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tt_room_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tt_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tt_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tt_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tt_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tt_today_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tt_user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tt_security_audit_logs ENABLE ROW LEVEL SECURITY;

-- Revoke direct anonymous write/read access on sensitive tables
REVOKE ALL ON public.tt_sessions FROM anon, authenticated;
REVOKE ALL ON public.tt_security_audit_logs FROM anon, authenticated;
REVOKE ALL ON public.tt_reports FROM anon, authenticated;
REVOKE ALL ON public.tt_blocks FROM anon, authenticated;
REVOKE ALL ON public.tt_users FROM anon;
REVOKE ALL ON public.tt_messages FROM anon;
REVOKE ALL ON public.tt_rooms FROM anon;
REVOKE ALL ON public.tt_room_members FROM anon;
REVOKE ALL ON public.tt_user_settings FROM anon;
REVOKE ALL ON public.tt_likes FROM anon;
REVOKE ALL ON public.tt_today_posts FROM anon;
