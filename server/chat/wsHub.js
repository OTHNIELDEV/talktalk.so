import { WebSocketServer } from 'ws';
import { config } from '../config.js';
import { sha256, verifySessionToken } from '../security/crypto.js';
import { parseCookies } from '../security/middleware.js';
import { analyzeMessageSafety } from '../security/pii.js';
import { cleanText } from '../security/validators.js';
import { getBlindHostState } from '../ai/engine.js';

export function attachWsHub(httpServer, repo) {
  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws',
    maxPayload: config.maxWsPayloadBytes
  });

  // userId -> Set<WebSocket>
  const userSockets = new Map();

  function registerSocket(userId, ws) {
    if (!userSockets.has(userId)) userSockets.set(userId, new Set());
    userSockets.get(userId).add(ws);
  }

  function unregisterSocket(userId, ws) {
    if (!userId) return;
    const set = userSockets.get(userId);
    if (!set) return;
    set.delete(ws);
    if (set.size === 0) userSockets.delete(userId);
  }

  function sendJson(ws, payload) {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify(payload));
    }
  }

  function emitToUsers(userIds, payload) {
    for (const uid of userIds) {
      const set = userSockets.get(uid);
      if (!set) continue;
      for (const client of set) {
        sendJson(client, payload);
      }
    }
  }

  async function authenticateToken(token) {
    if (!token) return null;
    const payload = verifySessionToken(token);
    if (!payload?.uid) return null;
    const session = await repo.findActiveSessionByTokenHash(sha256(token));
    if (!session) return null;
    return repo.findUserById(payload.uid);
  }

  // Heartbeat cleanup every 30s
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.isAlive === false) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
  }, 30_000);
  heartbeat.unref?.();

  wss.on('connection', async (ws, req) => {
    ws.isAlive = true;
    ws.on('pong', () => {
      ws.isAlive = true;
    });

    // Reject tokens in URL query string to prevent access-log leaks
    try {
      const parsedUrl = new URL(req.url || '/ws', 'http://localhost');
      if (parsedUrl.searchParams.has('token')) {
        sendJson(ws, {
          type: 'error',
          code: 'QUERY_TOKEN_FORBIDDEN',
          message: '보안상 URL 쿼리 토큰은 허용되지 않습니다.'
        });
        ws.close(4400, 'Query token forbidden');
        return;
      }
    } catch {
      ws.close(4400, 'Invalid URL');
      return;
    }

    let authedUser = null;
    const cookies = parseCookies(req.headers?.cookie);
    const cookieToken = cookies[config.cookieName];
    if (cookieToken) {
      authedUser = await authenticateToken(cookieToken);
      if (authedUser) {
        registerSocket(authedUser.id, ws);
        sendJson(ws, { type: 'auth:ok', userId: authedUser.id });
      }
    }

    // Require authentication within 5 seconds if cookie wasn't present
    const authTimeout = setTimeout(() => {
      if (!authedUser) {
        sendJson(ws, { type: 'error', code: 'AUTH_TIMEOUT', message: '인증 시간이 초과되었습니다.' });
        ws.close(4401, 'Auth required');
      }
    }, 5000);
    authTimeout.unref?.();

    // Per-connection sliding-window rate limiter (max 20 frames / 10s)
    const frameTimes = [];

    ws.on('message', async (raw) => {
      const now = Date.now();
      while (frameTimes.length && now - frameTimes[0] > 10_000) frameTimes.shift();
      if (frameTimes.length >= 20) {
        sendJson(ws, { type: 'error', code: 'RATE_LIMITED', message: '전송 속도가 너무 빠릅니다.' });
        return;
      }
      frameTimes.push(now);

      let frame;
      try {
        frame = JSON.parse(raw.toString('utf8'));
      } catch {
        sendJson(ws, { type: 'error', code: 'BAD_JSON', message: '잘못된 메시지 형식입니다.' });
        return;
      }

      if (!authedUser) {
        if (frame?.type === 'auth' && typeof frame.token === 'string') {
          const user = await authenticateToken(frame.token);
          if (!user) {
            sendJson(ws, { type: 'error', code: 'UNAUTHORIZED', message: '인증에 실패했습니다.' });
            ws.close(4401, 'Unauthorized');
            return;
          }
          authedUser = user;
          clearTimeout(authTimeout);
          registerSocket(user.id, ws);
          sendJson(ws, { type: 'auth:ok', userId: user.id });
        } else {
          sendJson(ws, { type: 'error', code: 'UNAUTHORIZED', message: '먼저 인증이 필요합니다.' });
          ws.close(4401, 'Unauthorized');
        }
        return;
      }

      if (frame?.type === 'ping') {
        sendJson(ws, { type: 'pong', ts: now });
        return;
      }

      if (frame?.type === 'typing' && typeof frame.roomId === 'string') {
        const room = await repo.getRoomForMember(frame.roomId, authedUser.id);
        if (!room) return;
        const targets = room.memberIds.filter((id) => id !== authedUser.id);
        emitToUsers(targets, {
          type: 'typing',
          roomId: room.id,
          userId: authedUser.id,
          active: Boolean(frame.active)
        });
        return;
      }

      if (frame?.type === 'message:send' && typeof frame.roomId === 'string') {
        const text = cleanText(frame.text, 2000);
        if (!text) return;
        const room = await repo.getRoomForMember(frame.roomId, authedUser.id);
        if (!room) {
          sendJson(ws, { type: 'error', code: 'FORBIDDEN', message: '접근 권한이 없는 대화방입니다.' });
          return;
        }
        const otherId = room.memberIds.find((id) => id !== authedUser.id);
        if (otherId && (await repo.isBlockedEitherWay(authedUser.id, otherId))) {
          sendJson(ws, { type: 'error', code: 'BLOCKED', message: '차단된 사용자에게는 메시지를 보낼 수 없습니다.' });
          return;
        }

        const safety = analyzeMessageSafety(text);
        if (safety.flagged) {
          await repo.logAudit({
            userId: authedUser.id,
            eventType: 'trust_shield_flagged',
            severity: safety.severity,
            meta: { roomId: room.id, category: safety.category }
          });
        }

        const msg = await repo.addMessage({
          roomId: room.id,
          senderId: authedUser.id,
          text,
          risk: safety
        });

        let blind = null;
        if (room.type === 'blind') {
          if (frame.isHostAnswer) await repo.advanceBlindHostStep(room.id);
          const count = await repo.countUserMessagesInRoom(room.id, authedUser.id);
          const updatedRoom = await repo.getRoomForMember(room.id, authedUser.id);
          blind = getBlindHostState(updatedRoom.hostStep, count);
        }

        emitToUsers(room.memberIds, {
          type: 'message:new',
          roomId: room.id,
          message: msg,
          blind,
          trustAlert: safety.flagged ? { category: safety.category, severity: safety.severity, keyword: safety.keyword } : null
        });
      }
    });

    ws.on('close', () => {
      clearTimeout(authTimeout);
      unregisterSocket(authedUser?.id, ws);
    });
  });

  wss.on('close', () => clearInterval(heartbeat));

  return {
    wss,
    emitToUsers
  };
}
