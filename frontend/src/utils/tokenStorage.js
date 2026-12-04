// Thin wrapper around localStorage. Every access is wrapped in try/catch because
// storage can throw (private mode, blocked cookies, quota).

const ACCESS_KEY = 'devflow.accessToken';
const REFRESH_KEY = 'devflow.refreshToken';
const USER_KEY = 'devflow.user';

function read(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    if (value == null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // ignore – the app still works for this tab, it just won't survive a reload
  }
}

export const tokenStorage = {
  getAccessToken: () => read(ACCESS_KEY),
  getRefreshToken: () => read(REFRESH_KEY),
  setTokens({ accessToken, refreshToken }) {
    write(ACCESS_KEY, accessToken);
    write(REFRESH_KEY, refreshToken);
  },
  getUser() {
    const raw = read(USER_KEY);
    try {
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  setUser(user) {
    write(USER_KEY, user ? JSON.stringify(user) : null);
  },
  clear() {
    write(ACCESS_KEY, null);
    write(REFRESH_KEY, null);
    write(USER_KEY, null);
  },
};
