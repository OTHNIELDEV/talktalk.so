// talktalk.so (tt.so) Frontend Client Engine SDK
// Encapsulates all REST API calls + Authenticated WebSocket / Realtime subscription

const RAW_ORIGIN = (import.meta.env?.VITE_API_ORIGIN || '').replace(/\/+$/, '');
const IS_NATIVE_REMOTE = Boolean(RAW_ORIGIN);
const API_BASE = RAW_ORIGIN ? `${RAW_ORIGIN}/api` : '/api';
const TAB_TOKEN_KEY = 'ttso_tab_token';

function getTabToken() {
  try {
    return sessionStorage.getItem(TAB_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setTabToken(token) {
  try {
    if (token) sessionStorage.setItem(TAB_TOKEN_KEY, token);
    else sessionStorage.removeItem(TAB_TOKEN_KEY);
  } catch {
    // ignore storage restrictions
  }
}

async function request(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  const tabToken = getTabToken();
  if (tabToken) headers.Authorization = `Bearer ${tabToken}`;
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    credentials: 'include',
    headers: Object.keys(headers).length ? headers : undefined,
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
  demoLogin: async (persona = 'male', { tabScoped = false } = {}) => {
    const res = await request('/auth/demo', { method: 'POST', body: { persona, tabScoped } });
    if ((tabScoped || IS_NATIVE_REMOTE) && res?.token) setTabToken(res.token);
    else if (!tabScoped && !IS_NATIVE_REMOTE) setTabToken('');
    return res;
  },
  signup: async (payload) => {
    const res = await request('/auth/signup', { method: 'POST', body: payload });
    if (IS_NATIVE_REMOTE && res?.token) setTabToken(res.token);
    else setTabToken('');
    return res;
  },
  login: async (payload) => {
    const res = await request('/auth/login', { method: 'POST', body: payload });
    if (IS_NATIVE_REMOTE && res?.token) setTabToken(res.token);
    else setTabToken('');
    return res;
  },
  logout: async () => {
    try {
      return await request('/auth/logout', { method: 'POST' });
    } finally {
      setTabToken('');
    }
  },

  // Profile & Settings
  updateProfile: (payload) => request('/profile', { method: 'PATCH', body: payload }),
  updateSettings: (payload) => request('/settings', { method: 'PATCH', body: payload }),

  // Global Membership & Account Security
  requestEmailOtp: () => request('/auth/verify-email/request', { method: 'POST' }),
  confirmEmailOtp: (code) => request('/auth/verify-email/confirm', { method: 'POST', body: { code } }),
  changePassword: (payload) => request('/auth/password/change', { method: 'POST', body: payload }),
  listSessions: () => request('/account/sessions'),
  revokeSession: (sessionId) =>
    request(`/account/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' }),
  revokeOtherSessions: () => request('/account/sessions/revoke-others', { method: 'POST' }),
  updateAccountStatus: (payload) => request('/account/status', { method: 'POST', body: payload }),

  // Launch Phase 2-4: Avatar Upload, Billing, Referral, Telemetry, Admin
  uploadAvatar: (dataUrl) => request('/media/avatar', { method: 'POST', body: { dataUrl } }),
  getBillingOrders: () => request('/billing/orders'),
  checkoutPlan: (planCode, provider) =>
    request('/billing/checkout', { method: 'POST', body: { planCode, ...(provider ? { provider } : {}) } }),
  getReferral: () => request('/referral'),
  logTelemetry: (eventType, meta = {}) =>
    request('/telemetry/event', { method: 'POST', body: { eventType, meta } }).catch(() => {}),
  getAdminOverview: () => request('/admin/overview'),
  moderateUser: (userId, action) =>
    request(`/admin/users/${encodeURIComponent(userId)}/moderate`, { method: 'POST', body: { action } }),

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
