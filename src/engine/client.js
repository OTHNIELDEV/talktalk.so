// talktalk.so (tt.so) Frontend Client Engine SDK
// Encapsulates all REST API calls + Authenticated WebSocket / Realtime subscription

const API_BASE = '/api';

async function request(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data.code || 'HTTP_ERROR';
    throw err;
  }
  return data;
}

export const ttEngine = {
  health: () => request('/health'),

  // Auth & Session
  me: () => request('/auth/me'),
  demoLogin: () => request('/auth/demo', { method: 'POST' }),
  signup: (payload) => request('/auth/signup', { method: 'POST', body: payload }),
  login: (payload) => request('/auth/login', { method: 'POST', body: payload }),
  logout: () => request('/auth/logout', { method: 'POST' }),

  // Profile & Settings
  updateProfile: (payload) => request('/profile', { method: 'PATCH', body: payload }),
  updateSettings: (payload) => request('/settings', { method: 'PATCH', body: payload }),

  // Discovery & Today Journal
  getDiscovery: () => request('/discovery'),
  getProfile: (id) => request(`/profiles/${encodeURIComponent(id)}`),
  getTodayPosts: () => request('/today'),
  createTodayPost: (body) => request('/today', { method: 'POST', body: { body } }),

  // Social Actions
  toggleLike: (targetId) => request(`/likes/${encodeURIComponent(targetId)}`, { method: 'POST' }),
  getBlocks: () => request('/blocks'),
  blockUser: (targetId) => request(`/blocks/${encodeURIComponent(targetId)}`, { method: 'POST' }),
  unblockUser: (targetId) => request(`/blocks/${encodeURIComponent(targetId)}`, { method: 'DELETE' }),
  reportUser: (payload) => request('/reports', { method: 'POST', body: payload }),

  // Rooms & Chat
  listRooms: () => request('/rooms'),
  openDirectRoom: (targetId) => request('/rooms/direct', { method: 'POST', body: { targetId } }),
  openBlindRoom: () => request('/blind/match', { method: 'POST' }),
  getRoomMessages: (roomId) => request(`/rooms/${encodeURIComponent(roomId)}/messages`),
  sendMessage: (roomId, text, isHostAnswer = false) =>
    request(`/rooms/${encodeURIComponent(roomId)}/messages`, {
      method: 'POST',
      body: { text, isHostAnswer }
    }),
  clearRoomMessages: (roomId) =>
    request(`/rooms/${encodeURIComponent(roomId)}/messages`, { method: 'DELETE' }),
  pinRoom: (roomId, pinned) =>
    request(`/rooms/${encodeURIComponent(roomId)}/pin`, { method: 'PATCH', body: { pinned } }),

  // AI Concierge
  getWingmanReply: (roomId, tone) =>
    request('/ai/wingman', { method: 'POST', body: { roomId, tone } }),
  translateMessage: (text, partnerId, targetLang) =>
    request('/ai/translate', {
      method: 'POST',
      body: { text, ...(partnerId ? { partnerId } : {}), ...(targetLang ? { targetLang } : {}) }
    }),
  synthesizeOnboarding: (payload) =>
    request('/ai/onboarding', { method: 'POST', body: payload }),

  // Real-time WebSocket connection (cookie authenticated; gracefully no-ops on serverless hosts)
  connectWs(onEvent) {
    if (typeof window === 'undefined') return () => {};
    // Only connect WS when running on localhost or non-serverless WS host
    const isLocal =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (!isLocal) {
      return () => {};
    }
    let closed = false;
    let ws = null;
    let reconnectTimer = null;

    function open() {
      if (closed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          onEvent?.(msg);
        } catch {
          // ignore invalid frame
        }
      };
      ws.onclose = () => {
        if (!closed) {
          reconnectTimer = setTimeout(open, 2500);
        }
      };
    }

    open();
    return () => {
      closed = true;
      clearTimeout(reconnectTimer);
      try {
        ws?.close();
      } catch {
        // ignore
      }
    };
  }
};
