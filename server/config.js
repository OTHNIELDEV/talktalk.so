import crypto from 'node:crypto';

const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);

// In production, TT_TOKEN_SECRET MUST be supplied via environment variable.
// In local dev/test, generate a deterministic-per-process cryptographic fallback.
const fallbackDevSecret = crypto
  .createHash('sha256')
  .update(`ttso-local-dev-${process.cwd()}`)
  .digest('hex');

export const config = {
  isProd,
  port: Number(process.env.PORT || 4174),
  tokenSecret: process.env.TT_TOKEN_SECRET || fallbackDevSecret,
  sessionTtlMs: 7 * 24 * 60 * 60 * 1000, // 7 days
  cookieName: 'tt_session',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  supabaseUrl: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',
  supabaseServiceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  bridgeSecret: process.env.TT_BRIDGE_SECRET || '',
  sqlitePath: process.env.TT_SQLITE_PATH || 'server/data/ttso.db',
  allowedOrigins: (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  blindRevealThreshold: 4,
  maxWsPayloadBytes: 4096
};
