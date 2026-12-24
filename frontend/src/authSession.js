// Keeps people signed in: the login access token lasts 60 minutes, so when the
// server answers 401 we swap the saved refresh token for a new access token
// (POST /api/token/refresh/) and retry the request once. If the refresh token
// has also expired (after 1 day) the session ends and the login page opens.
import axios from 'axios';
import { API_ORIGIN } from './config';
import { appAlert } from './components/AppDialog';
import { EXPIRED_FLAG, IDLE_MINUTES } from './sessionGuard';

const REFRESH_URL = `${API_ORIGIN}/api/token/refresh/`;
const NO_RETRY = ['/api/login/', '/api/token/refresh/', '/api/auth/'];

let refreshing = null; // one refresh at a time, shared by every request that failed together

const bearerOf = (config) => {
  const h = config?.headers;
  const v = h && (typeof h.get === 'function' ? h.get('Authorization') : h.Authorization);
  return typeof v === 'string' && v.startsWith('Bearer ') ? v.slice(7) : null;
};

const refreshAccess = (usedToken) => {
  // Another request already renewed the token: just use the new one.
  const current = localStorage.getItem('access_token');
  if (current && usedToken && current !== usedToken) return Promise.resolve(current);
  if (!refreshing) {
    const refresh = localStorage.getItem('refresh_token');
    if (!refresh) return Promise.reject(Object.assign(new Error('No refresh token'), { expired: true }));
    refreshing = axios.post(REFRESH_URL, { refresh })
      .then((res) => {
        localStorage.setItem('access_token', res.data.access);
        if (res.data.refresh) localStorage.setItem('refresh_token', res.data.refresh);
        return res.data.access;
      })
      .catch((err) => {
        const code = err?.response?.status;
        if (code === 400 || code === 401) err.expired = true; // refresh token invalid or expired
        throw err;
      })
      .finally(() => { refreshing = null; });
  }
  return refreshing;
};

const endSession = () => {
  if (!localStorage.getItem('access_token')) return; // already signed out
  localStorage.clear();
  sessionStorage.setItem(EXPIRED_FLAG, '1');
  if (window.location.pathname !== '/' && window.location.pathname !== '/login') window.location.href = '/';
  else window.location.reload();
};

axios.interceptors.response.use(
  (res) => res,
  async (error) => {
    const { config, response } = error;
    if (!config || !response || response.status !== 401 || config._ykRetried) throw error;
    if (NO_RETRY.some((p) => (config.url || '').includes(p))) throw error;
    const used = bearerOf(config);
    if (!used) throw error; // a request that was not signed in to begin with

    let access;
    try {
      access = await refreshAccess(used);
    } catch (err) {
      if (err.expired) endSession();
      throw error;
    }
    config._ykRetried = true;
    if (typeof config.headers?.set === 'function') config.headers.set('Authorization', `Bearer ${access}`);
    else config.headers = { ...(config.headers || {}), Authorization: `Bearer ${access}` };
    return axios(config);
  },
);

// After a forced sign-out, explain why on the login page.
export const showSessionExpiredNotice = () => {
  const reason = sessionStorage.getItem(EXPIRED_FLAG);
  if (!reason) return;
  sessionStorage.removeItem(EXPIRED_FLAG);
  setTimeout(() => appAlert({
    tone: 'info',
    title: 'Your session has expired',
    // 'idle' is set by sessionGuard.js when nobody used the page for IDLE_MINUTES
    message: reason === 'idle'
      ? `For your security you were signed out after ${IDLE_MINUTES} minutes without activity. Please sign in again.`
      : 'For your security you were signed out after a long time away. Please sign in again.',
    confirmText: 'OK',
  }), 500);
};
