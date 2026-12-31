'use client';

import { useQueryClient } from '@tanstack/react-query';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { AuthResponse, UserProfile } from 'shared';
import {
  BACKEND_STATUS_EVENT,
  BackendStatusEventDetail,
} from '@/services/http-client';
import type { AuthContextValue } from '@/types';
import { ApiError, isBackendUnreachableError } from '@/utils/error';
import { apiClient, getStoredToken, setStoredToken } from './api';

const USER_CACHE_KEY = 'livestream_contest_user_cache';

function getCachedUser(): UserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(USER_CACHE_KEY);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  } catch {
    return null;
  }
}

function setCachedUser(user: UserProfile | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (user) {
      window.localStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
    } else {
      window.localStorage.removeItem(USER_CACHE_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setCachedUser(null);
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      const profile = await apiClient.getMe();
      setCachedUser(profile);
      setUser(profile);
    } catch (err) {
      // Only clear login session on a real 401 Unauthorized.
      // If local/cloud backend is temporarily offline, preserve cached user & JWT
      // so the user isn't logged out while waiting for backend reconnection.
      if (err instanceof ApiError && err.statusCode === 401) {
        setStoredToken(null);
        setCachedUser(null);
        setUser(null);
      } else if (isBackendUnreachableError(err)) {
        const cached = getCachedUser();
        if (cached) {
          setUser(cached);
        }
      } else {
        const cached = getCachedUser();
        setUser(cached);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  // Auto re-sync profile when backend recovers from offline state
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let wasOffline = false;
    const handleStatus = (event: Event) => {
      const detail = (event as CustomEvent<BackendStatusEventDetail>).detail;
      if (!detail) return;
      if (!detail.online) {
        wasOffline = true;
      } else if (wasOffline && getStoredToken()) {
        wasOffline = false;
        void refreshUser();
      }
    };
    window.addEventListener(BACKEND_STATUS_EVENT, handleStatus);
    return () => window.removeEventListener(BACKEND_STATUS_EVENT, handleStatus);
  }, [refreshUser]);

  const setSession = useCallback(
    (auth: AuthResponse) => {
      queryClient.clear();
      setStoredToken(auth.accessToken);
      setCachedUser(auth.user);
      setUser(auth.user);
      setIsLoading(false);
    },
    [queryClient],
  );

  const logout = useCallback(() => {
    setStoredToken(null);
    setCachedUser(null);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  return (
    <AuthContext.Provider
      value={{ user, isLoading, setSession, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
