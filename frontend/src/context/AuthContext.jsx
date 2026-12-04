import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/auth';
import { setAuthHandlers } from '../api/client';
import { tokenStorage } from '../utils/tokenStorage';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // Start from whatever was stored so a page reload keeps the user signed in.
  const [user, setUser] = useState(() => (tokenStorage.getAccessToken() ? tokenStorage.getUser() : null));

  const saveSession = useCallback((auth) => {
    tokenStorage.setTokens(auth);
    tokenStorage.setUser(auth.user);
    setUser(auth.user);
  }, []);

  // Let the axios client tell us when the refresh token is dead or rotated.
  useEffect(() => {
    setAuthHandlers({
      onFailure: () => setUser(null),
      onRefreshed: (auth) => auth.user && setUser(auth.user),
    });
  }, []);

  const login = useCallback(async (credentials) => {
    const auth = await authApi.login(credentials);
    saveSession(auth);
    return auth.user;
  }, [saveSession]);

  const register = useCallback(async (body) => {
    const auth = await authApi.register(body);
    saveSession(auth);
    return auth.user;
  }, [saveSession]);

  const logout = useCallback(async () => {
    const refreshToken = tokenStorage.getRefreshToken();
    tokenStorage.clear();
    setUser(null);
    if (refreshToken) {
      try {
        await authApi.logout(refreshToken);
      } catch {
        // the local session is gone either way
      }
    }
  }, []);

  const updateUser = useCallback((nextUser) => {
    tokenStorage.setUser(nextUser);
    setUser(nextUser);
  }, []);

  const value = useMemo(
    () => ({ user, isAdmin: user?.globalRole === 'ADMIN', login, register, logout, updateUser }),
    [user, login, register, logout, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

// Exported for tests that want to render components with a fake user.
export { AuthContext };
