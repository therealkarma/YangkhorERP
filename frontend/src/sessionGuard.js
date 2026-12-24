// Session rules that sit on top of the normal login (authSession.js still renews the token):
//   1. Idle timeout: nobody touches HRO for IDLE_MINUTES -> warning -> signed out.
//      The time is shared by every open tab, so working in one tab keeps the others signed in.
//   2. "Remember me" not ticked: the login ends when the browser is closed.
// The warning itself is drawn by components/SessionGuard.jsx.

export const IDLE_MINUTES = 30; // change this to make the timeout shorter or longer
export const WARN_SECONDS = 60; // how long the "Stay signed in?" warning is shown

const IDLE_MS = IDLE_MINUTES * 60 * 1000;
const WARN_MS = WARN_SECONDS * 1000;

const ACTIVITY_KEY = 'hro_last_activity';     // time of the last mouse / key / touch, in any tab
const BROWSER_ONLY_KEY = 'hro_browser_only';  // set when "Remember me" was not ticked
const BROWSER_COOKIE = 'hro_browser_open';    // has no expiry date, so the browser drops it on close
export const EXPIRED_FLAG = 'hro_session_expired';

// Only the login is removed. device_id / scan_count (QR attendance) and page preferences stay.
const LOGIN_KEYS = ['access_token', 'refresh_token', 'user_role', 'user_id', 'username', 'user_gender',
  'user_profile_pic', 'remember_me', BROWSER_ONLY_KEY];

export const isSignedIn = () => !!localStorage.getItem('access_token');
export const isGuardedPage = () => ['/dashboard', '/change-password'].includes(window.location.pathname.replace(/\/+$/, ''));

const hasBrowserCookie = () => document.cookie.split('; ').includes(`${BROWSER_COOKIE}=1`);

export const markActive = () => localStorage.setItem(ACTIVITY_KEY, String(Date.now()));

const idleMs = () => {
  const last = Number(localStorage.getItem(ACTIVITY_KEY));
  if (!last || last > Date.now() + 5000) { markActive(); return 0; } // first run, or the clock was changed
  return Date.now() - last;
};

export const idleState = () => {
  const idle = idleMs();
  return {
    warning: idle >= IDLE_MS,
    expired: idle >= IDLE_MS + WARN_MS,
    secondsLeft: Math.max(0, Math.ceil((IDLE_MS + WARN_MS - idle) / 1000)),
  };
};

// Called by the login page right after a successful login.
export const startSession = (rememberMe) => {
  markActive();
  localStorage.removeItem(BROWSER_ONLY_KEY);
  if (rememberMe) return;
  document.cookie = `${BROWSER_COOKIE}=1; path=/; SameSite=Lax${window.location.protocol === 'https:' ? '; Secure' : ''}`;
  // if cookies are blocked, skip the rule instead of signing people out on every refresh
  if (hasBrowserCookie()) localStorage.setItem(BROWSER_ONLY_KEY, '1');
};

const forgetLogin = (reason) => {
  LOGIN_KEYS.forEach((k) => localStorage.removeItem(k));
  Object.keys(sessionStorage).filter((k) => k.startsWith('hro_')).forEach((k) => sessionStorage.removeItem(k)); // open page/tab
  if (reason) sessionStorage.setItem(EXPIRED_FLAG, reason); // the login page explains why
};

export const signOut = (reason) => {
  forgetLogin(reason);
  window.location.href = '/';
};

// Runs once when the site is opened, before anything is drawn.
export const checkSessionOnOpen = () => {
  if (!isSignedIn()) return;
  const browserWasClosed = localStorage.getItem(BROWSER_ONLY_KEY) && !hasBrowserCookie();
  const remembered = localStorage.getItem('remember_me') === 'true';
  if (remembered && !browserWasClosed) { markActive(); return; } // coming back later is what "Remember me" is for
  const idleTooLong = idleState().expired;
  if (!browserWasClosed && !idleTooLong) return;
  forgetLogin(browserWasClosed ? null : 'idle');
  if (isGuardedPage()) window.history.replaceState(null, '', '/');
};
