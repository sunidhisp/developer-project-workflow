// Shared Axios instance.
//  - attaches the access token to every request
//  - on a 401 it refreshes the token ONCE (concurrent requests share the same
//    refresh call), then retries the original request
//  - if the refresh fails, tokens are cleared and the auth-failure handler runs
import axios from 'axios';
import { tokenStorage } from '../utils/tokenStorage';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// AuthContext registers callbacks here so the client can tell React about changes.
let onAuthFailure = () => {};
let onTokensRefreshed = () => {};
export function setAuthHandlers({ onFailure, onRefreshed }) {
  onAuthFailure = onFailure ?? (() => {});
  onTokensRefreshed = onRefreshed ?? (() => {});
}

// Endpoints that must never trigger a refresh (they are the auth flow itself).
const AUTH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];
const isAuthRequest = (config) => AUTH_PATHS.some((path) => config.url?.includes(path));

api.interceptors.request.use((config) => {
  const token = tokenStorage.getAccessToken();
  if (token && !isAuthRequest(config)) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// The single in-flight refresh. While it is pending, every 401 waits on it.
let refreshPromise = null;

export function refreshAccessToken() {
  if (!refreshPromise) {
    const refreshToken = tokenStorage.getRefreshToken();
    const request = refreshToken
      ? api.post('/auth/refresh', { refreshToken })
      : Promise.reject(new Error('No refresh token'));

    refreshPromise = request
      .then(({ data }) => {
        tokenStorage.setTokens(data);
        if (data.user) tokenStorage.setUser(data.user);
        onTokensRefreshed(data);
        return data.accessToken;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const shouldRefresh =
      error.response?.status === 401 && original && !original._retried && !isAuthRequest(original);

    if (!shouldRefresh) return Promise.reject(error);

    original._retried = true;
    try {
      const newToken = await refreshAccessToken();
      original.headers.Authorization = `Bearer ${newToken}`;
      return api(original);
    } catch (refreshError) {
      tokenStorage.clear();
      onAuthFailure();
      return Promise.reject(refreshError);
    }
  },
);
