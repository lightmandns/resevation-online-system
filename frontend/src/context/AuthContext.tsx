import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from '../lib/api';
import type { AuthUser, LoginResponse, NotificationItem } from '../types/api';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  unreadCount: number;
  login: (email: string, password: string, rememberMe: boolean) => Promise<LoginResponse>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshUnreadCount: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<AuthUser | null>>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const USER_CACHE_KEY = 'mazaya_user';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const raw = localStorage.getItem(USER_CACHE_KEY);
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState<boolean>(Boolean(getStoredToken()));
  const [unreadCount, setUnreadCount] = useState<number>(0);

  const clearSession = useCallback(() => {
    setStoredToken(null);
    localStorage.removeItem(USER_CACHE_KEY);
    setToken(null);
    setUser(null);
    setUnreadCount(0);
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    if (!getStoredToken()) {
      setUnreadCount(0);
      return;
    }
    try {
      const res = await api.get<NotificationItem[]>('/notifications', {
        belum_dibaca: true,
        page: 1,
        per_page: 1,
      });
      setUnreadCount(res.meta?.total ?? (Array.isArray(res.data) ? res.data.length : 0));
    } catch {
      // Ignore silent badge refresh error
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const activeToken = getStoredToken();
    if (!activeToken) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get<AuthUser>('/auth/me');
      setUser(res.data);
      localStorage.setItem(USER_CACHE_KEY, JSON.stringify(res.data));
      await refreshUnreadCount();
    } catch {
      clearSession();
    } finally {
      setLoading(false);
    }
  }, [clearSession, refreshUnreadCount]);

  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  useEffect(() => {
    const onUnauthorized = () => {
      clearSession();
    };
    window.addEventListener('mazaya:unauthorized', onUnauthorized);
    return () => window.removeEventListener('mazaya:unauthorized', onUnauthorized);
  }, [clearSession]);

  const login = useCallback(
    async (email: string, password: string, rememberMe: boolean) => {
      const res = await api.post<LoginResponse>(
        '/auth/login',
        { email, password, remember_me: rememberMe },
        true
      );
      setStoredToken(res.data.token);
      setToken(res.data.token);
      setUser(res.data.user);
      localStorage.setItem(USER_CACHE_KEY, JSON.stringify(res.data.user));
      void refreshUnreadCount();
      return res.data;
    },
    [refreshUnreadCount]
  );

  const logout = useCallback(async () => {
    try {
      if (getStoredToken()) {
        await api.post('/auth/logout', {}, true);
      }
    } catch {
      // Proceed with local cleanup even if backend rejects expired token
    } finally {
      clearSession();
    }
  }, [clearSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        unreadCount,
        login,
        logout,
        refreshProfile,
        refreshUnreadCount,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider');
  return ctx;
}
