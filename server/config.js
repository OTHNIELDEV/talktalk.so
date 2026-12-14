import crypto from 'node:crypto';

const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);

// In production, TT_TOKEN_SECRET MUST be supplied via environment variable.
// In local dev/test, generate a deterministic-per-process cryptographic fallback.
const fallbackDevSecret = crypto
  .createHash('sha256')
  .update(`ttso-local-dev-${process.cwd()}`)
  .digest('hex');

function cleanEnv(val = '') {
  return String(val || '')
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .trim();
}

export const config = {
  isProd,
  port: Number(process.env.PORT || 4174),
  tokenSecret: cleanEnv(process.env.TT_TOKEN_SECRET) || fallbackDevSecret,
  sessionTtlMs: 7 * 24 * 60 * 60 * 1000, // 7 days
  cookieName: 'tt_session',
  geminiApiKey: cleanEnv(process.env.GEMINI_API_KEY),
  geminiModel: cleanEnv(process.env.GEMINI_MODEL) || 'gemini-2.5-flash',
  resendApiKey: cleanEnv(process.env.RESEND_API_KEY),
  resendFromEmail: cleanEnv(process.env.RESEND_FROM_EMAIL) || 'talktalk.so <noreply@talktalk.so>',
  stripeSecretKey: cleanEnv(process.env.STRIPE_SECRET_KEY),
  stripeWebhookSecret: cleanEnv(process.env.STRIPE_WEBHOOK_SECRET),
  tossSecretKey: cleanEnv(process.env.TOSS_SECRET_KEY),
  supabaseUrl: cleanEnv(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL),
  supabaseServiceKey: cleanEnv(process.env.SUPABASE_SERVICE_ROLE_KEY),
  bridgeSecret: cleanEnv(process.env.TT_BRIDGE_SECRET),
  sqlitePath: cleanEnv(process.env.TT_SQLITE_PATH) || 'server/data/ttso.db',
  allowedOrigins: (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  blindRevealThreshold: 4,
  maxWsPayloadBytes: 4096
};
