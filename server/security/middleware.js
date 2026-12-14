import { config } from '../config.js';
import { sha256, verifySessionToken } from './crypto.js';

export function parseCookies(cookieHeader = '') {
  const result = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export function extractToken(req) {
  const auth = req.headers?.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  const cookies = parseCookies(req.headers?.cookie);
  return cookies[config.cookieName] || null;
}

export function setSessionCookie(res, token) {
  const parts = [
    `${config.cookieName}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(config.sessionTtlMs / 1000)}`
  ];
  if (config.isProd) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res) {
  const parts = [
    `${config.cookieName}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0'
  ];
  if (config.isProd) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net; font-src 'self' https://fonts.gstatic.com https://cdn.jsdelivr.net; connect-src 'self' ws: wss: https://*.supabase.co wss://*.supabase.co; frame-ancestors 'none'; base-uri 'self';"
  );
  if (config.isProd) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
}

function isOriginAllowed(origin) {
  if (!origin) return true;
  if (config.allowedOrigins.includes(origin)) return true;
  try {
    const url = new URL(origin);
    if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return true;
    if (url.hostname === 'talktalk.so' || url.hostname.endsWith('.talktalk.so')) return true;
    if (url.hostname.endsWith('.vercel.app')) return true;
  } catch {
    return false;
  }
  return false;
}

export function strictCors(req, res, next) {
  const origin = req.headers.origin;
  if (origin && isOriginAllowed(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
}

export function createRateLimiter({ windowMs = 60_000, max = 120, keyPrefix = 'api' } = {}) {
  const buckets = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const id = req.user?.id || req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${id}`;
    const entry = buckets.get(key) || [];
    const recent = entry.filter((ts) => now - ts < windowMs);
    if (recent.length >= max) {
      res.setHeader('Retry-After', String(Math.ceil(windowMs / 1000)));
      res.status(429).json({
        error: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.',
        code: 'RATE_LIMITED'
      });
      return;
    }
    recent.push(now);
    buckets.set(key, recent);
    // Occasional lightweight cleanup
    if (buckets.size > 5000) {
      for (const [k, arr] of buckets) {
        if (!arr.length || now - arr[arr.length - 1] > windowMs) buckets.delete(k);
      }
    }
    next();
  };
}

export function createAuthGuard(repo) {
  return async function requireAuth(req, res, next) {
    try {
      const token = extractToken(req);
      if (!token) {
        res.status(401).json({ error: '로그인이 필요합니다.', code: 'UNAUTHORIZED' });
        return;
      }
      const payload = verifySessionToken(token);
      if (!payload?.uid) {
        res.status(401).json({ error: '세션이 만료되었거나 유효하지 않습니다.', code: 'INVALID_SESSION' });
        return;
      }
      const [session, user] = await Promise.all([
        repo.findActiveSessionByTokenHash(sha256(token)),
        repo.findUserById(payload.uid)
      ]);
      if (!session) {
        res.status(401).json({ error: '폐기된 세션입니다. 다시 로그인해 주세요.', code: 'SESSION_REVOKED' });
        return;
      }
      if (!user) {
        res.status(401).json({ error: '계정을 찾을 수 없습니다.', code: 'USER_NOT_FOUND' });
        return;
      }
      req.user = user;
      req.sessionToken = token;
      next();
    } catch (err) {
      next(err);
    }
  };
}
