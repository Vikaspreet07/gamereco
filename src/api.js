// Browser sessions use HttpOnly cookies (gamereco_session) + X-CSRF-Token;
// avoid storing session tokens in localStorage where scripts could read them.
export function getStoredToken() {
  try {
    localStorage.removeItem('gamereco_token');
  } catch {
    // ignore storage errors
  }
  return null;
}

export function setStoredToken() {
  try {
    localStorage.removeItem('gamereco_token');
  } catch {
    // ignore storage errors
  }
}

function getCsrfToken() {
  const match = document.cookie.match(/(?:^|; )gamereco_csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

async function apiFetch(path, options = {}) {
  const token = getStoredToken();
  const method = (options.method || 'GET').toUpperCase();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrf = getCsrfToken();
    if (csrf) {
      headers['X-CSRF-Token'] = csrf;
    }
  }

  const res = await fetch(path, {
    ...options,
    credentials: 'include',
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || `Request failed (${res.status})`);
    error.retryAfter = data.retryAfter;
    throw error;
  }
  return data;
}

export const api = {
  emailStatus: () => apiFetch('/api/auth/email-status', { cache: 'no-store' }),
  me: () => apiFetch('/api/auth/me'),
  updateProfile: (payload) =>
    apiFetch('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  login: (email, password) =>
    apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  signup: (name, email, password) =>
    apiFetch('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    }),
  signupVerify: (email, otp, challengeId) =>
    apiFetch('/api/auth/signup/verify', {
      method: 'POST',
      body: JSON.stringify({ email, otp, challengeId }),
    }),
  signupResend: (email, challengeId) =>
    apiFetch('/api/auth/signup/resend', {
      method: 'POST',
      body: JSON.stringify({ email, challengeId }),
    }),
  requestReset: (email) =>
    apiFetch('/api/auth/password-reset/request', {
      method: 'POST', body: JSON.stringify({ email }),
    }),
  confirmReset: (email, otp, challengeId, newPassword) =>
    apiFetch('/api/auth/password-reset/confirm', {
      method: 'POST', body: JSON.stringify({ email, otp, challengeId, newPassword }),
    }),
  logout: () => apiFetch('/api/auth/logout', { method: 'POST' }),

  searchGames: (query) => apiFetch(`/api/games/search?q=${encodeURIComponent(query)}`),
  getGameDetails: (appId) => apiFetch(`/api/games/details/${appId}`),

  syncRank: () => apiFetch('/api/rank/sync', { method: 'POST' }),
  leaderboard: () => apiFetch('/api/leaderboard'),
  getJourneys: () => apiFetch('/api/journeys'),
  createJourney: (payload) =>
    apiFetch('/api/journeys', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateJourney: (id, payload) =>
    apiFetch(`/api/journeys/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  addJourneyLog: (id, payload) =>
    apiFetch(`/api/journeys/${id}/logs`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteJourney: (id) =>
    apiFetch(`/api/journeys/${id}`, {
      method: 'DELETE',
    }),

  aiChat: (message, contextId) =>
    apiFetch('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ message, contextId }),
    }),

  getSagas: () => apiFetch('/api/sagas'),
  getSagaGuide: (query) => apiFetch(`/api/sagas/guide?q=${encodeURIComponent(query)}`),
  createSaga: (payload) =>
    apiFetch('/api/sagas', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  toggleSagaStep: (sagaId, order, completed) =>
    apiFetch(`/api/sagas/${sagaId}/steps/${order}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed }),
    }),
};
