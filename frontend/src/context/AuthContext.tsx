import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, LOGOUT_EVENT, refreshSession, setAccessToken, unwrap } from '@/lib/api';
import { queryClient } from '@/lib/queryClient';
import type { AuthResponse, Role, User } from '@/types/api';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}
export interface ProfileInput {
  name?: string;
  phone?: string;
  avatarUrl?: string;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (input: RegisterInput) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateProfile: (input: ProfileInput) => Promise<User>;
  hasRole: (...roles: Role[]) => boolean;
  isStaff: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Restore session silently from the httpOnly refresh cookie.
  useEffect(() => {
    let active = true;
    refreshSession()
      .then((res) => {
        if (active) setUser(res.user);
      })
      .catch(() => {
        setAccessToken(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onLogout = () => {
      setAccessToken(null);
      setUser(null);
      queryClient.removeQueries({ queryKey: ['cart'] });
    };
    window.addEventListener(LOGOUT_EVENT, onLogout);
    return () => window.removeEventListener(LOGOUT_EVENT, onLogout);
  }, []);

  const applyAuth = useCallback((res: AuthResponse) => {
    setAccessToken(res.accessToken);
    setUser(res.user);
    return res.user;
  }, []);

  const login = useCallback(
    async (email: string, password: string) =>
      applyAuth(await unwrap<AuthResponse>(api.post('/auth/login', { email, password }))),
    [applyAuth],
  );

  const register = useCallback(
    async (input: RegisterInput) => applyAuth(await unwrap<AuthResponse>(api.post('/auth/register', input))),
    [applyAuth],
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      /* cookie may already be gone */
    }
    setAccessToken(null);
    setUser(null);
    queryClient.removeQueries({ queryKey: ['cart'] });
    queryClient.removeQueries({ queryKey: ['me'] });
  }, []);

  const refreshUser = useCallback(async () => {
    const { user: me } = await unwrap<{ user: User }>(api.get('/auth/me'));
    setUser(me);
  }, []);

  const updateProfile = useCallback(async (input: ProfileInput) => {
    const { user: me } = await unwrap<{ user: User }>(api.patch('/auth/me', input));
    setUser(me);
    return me;
  }, []);

  const hasRole = useCallback((...roles: Role[]) => !!user && roles.includes(user.role), [user]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      login,
      register,
      logout,
      refreshUser,
      updateProfile,
      hasRole,
      isStaff: user?.role === 'super_admin' || user?.role === 'editor',
    }),
    [user, loading, login, register, logout, refreshUser, updateProfile, hasRole],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
