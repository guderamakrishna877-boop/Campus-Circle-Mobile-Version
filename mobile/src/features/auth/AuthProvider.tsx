/**
 * Auth provider — session bootstrap, login/logout, and graceful handling of
 * session expiry. The backend is authoritative: every screen's data comes
 * from authenticated API calls, never from local role claims.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { onUnauthorized } from '@/api/client';
import * as endpoints from '@/api/endpoints';
import { ApiError } from '@/api/errors';
import {
  clearAllTokens,
  getAccessToken,
  hydrateSession,
  setAccessToken,
} from '@/api/session';
import { queryClient } from '@/api/queryClient';
import type { UserMe } from '@/types/api';

const USER_CACHE_KEY = 'cc_user_cache';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

interface AuthContextValue {
  status: AuthStatus;
  user: UserMe | null;
  /** True when the profile came from the local cache (offline launch). */
  isStaleProfile: boolean;
  /** Set when a rejected token forced the user back to sign-in. */
  sessionExpired: boolean;
  login: (accessToken: string) => Promise<UserMe>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<UserMe | null>;
  setUser: (user: UserMe) => void;
  clearSessionExpired: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function cacheUser(user: UserMe): Promise<void> {
  try {
    const SecureStore = await import('expo-secure-store');
    await SecureStore.setItemAsync(USER_CACHE_KEY, JSON.stringify(user));
  } catch {
    /* caching is best-effort */
  }
}

async function readCachedUser(): Promise<UserMe | null> {
  try {
    const SecureStore = await import('expo-secure-store');
    const raw = await SecureStore.getItemAsync(USER_CACHE_KEY);
    return raw ? (JSON.parse(raw) as UserMe) : null;
  } catch {
    return null;
  }
}

async function dropCachedUser(): Promise<void> {
  try {
    const SecureStore = await import('expo-secure-store');
    await SecureStore.deleteItemAsync(USER_CACHE_KEY);
  } catch {
    /* best-effort */
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUserState] = useState<UserMe | null>(null);
  const [isStaleProfile, setIsStaleProfile] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const bootstrapped = useRef(false);

  const applySession = useCallback(async (next: UserMe, stale = false) => {
    setUserState(next);
    setIsStaleProfile(stale);
    setStatus('authenticated');
    if (!stale) void cacheUser(next);
  }, []);

  const endSession = useCallback(async (expired: boolean) => {
    await clearAllTokens();
    await dropCachedUser();
    setUserState(null);
    setIsStaleProfile(false);
    setStatus('unauthenticated');
    if (expired) setSessionExpired(true);
    queryClient.clear();
  }, []);

  // ---- bootstrap: restore the stored session once per launch ---------------
  useEffect(() => {
    if (bootstrapped.current) return;
    bootstrapped.current = true;

    (async () => {
      const token = await hydrateSession();
      if (!token) {
        setStatus('unauthenticated');
        return;
      }
      try {
        const me = await endpoints.getCurrentUser();
        await applySession(me);
      } catch (error) {
        if (error instanceof ApiError && error.isUnauthorized) {
          // Token rejected server-side (expired / revoked / password reset).
          await endSession(true);
        } else if (error instanceof ApiError && error.isNetworkError) {
          // Offline launch: keep the token, restore the cached identity so the
          // app opens; data queries surface their own offline states.
          const cached = await readCachedUser();
          if (cached) {
            setUserState(cached);
            setIsStaleProfile(true);
            setStatus('authenticated');
          } else {
            setStatus('unauthenticated');
          }
        } else {
          // Unexpected server error — keep the session, let screens retry.
          const cached = await readCachedUser();
          if (cached) {
            setUserState(cached);
            setIsStaleProfile(true);
          }
          setStatus(cached ? 'authenticated' : 'unauthenticated');
        }
      }
    })();
  }, [applySession, endSession]);

  // ---- global 401 handler -------------------------------------------------
  useEffect(() => {
    onUnauthorized(() => {
      if (getAccessToken()) void endSession(true);
    });
    return () => onUnauthorized(null);
  }, [endSession]);

  const login = useCallback(
    async (accessToken: string): Promise<UserMe> => {
      await setAccessToken(accessToken);
      const me = await endpoints.getCurrentUser();
      await applySession(me);
      setSessionExpired(false);
      queryClient.clear();
      return me;
    },
    [applySession],
  );

  const logout = useCallback(async () => {
    try {
      if (getAccessToken()) await endpoints.logout();
    } catch {
      // Best-effort: the local session is cleared regardless of the server
      // result (mirrors the web AuthContext).
    }
    await endSession(false);
    setSessionExpired(false);
  }, [endSession]);

  const refreshUser = useCallback(async (): Promise<UserMe | null> => {
    if (!getAccessToken()) return null;
    try {
      const me = await endpoints.getCurrentUser();
      setUserState(me);
      setIsStaleProfile(false);
      void cacheUser(me);
      return me;
    } catch (error) {
      if (error instanceof ApiError && error.isUnauthorized) await endSession(true);
      return null;
    }
  }, [endSession]);

  const setUser = useCallback((next: UserMe) => {
    setUserState(next);
    setIsStaleProfile(false);
    void cacheUser(next);
  }, []);

  const clearSessionExpired = useCallback(() => setSessionExpired(false), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      isStaleProfile,
      sessionExpired,
      login,
      logout,
      refreshUser,
      setUser,
      clearSessionExpired,
    }),
    [status, user, isStaleProfile, sessionExpired, login, logout, refreshUser, setUser, clearSessionExpired],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
