'use client';

import { useQueryClient } from '@tanstack/react-query';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { toast } from 'sonner';
import {
  API_BASE_URL,
  BACKEND_STATUS_EVENT,
  BackendHealthCheckResult,
  BackendStatusEventDetail,
  checkBackendHealth,
  emitBackendStatusEvent,
  getEffectiveApiBaseUrl,
  getRuntimeApiBaseUrl,
  isLikelyVercelWithoutBackend,
  setRuntimeApiBaseUrl,
} from '@/services/http-client';
import type {
  BackendConnectionState,
  BackendStatusContextValue,
} from '@/types';

export type { BackendConnectionState, BackendStatusContextValue };

const AUTO_RETRY_INTERVAL_SEC = 30;
const MAX_AUTO_RETRIES = 4;
const RECOVERY_INVALIDATE_COOLDOWN_MS = 15_000;

const BackendStatusContext = createContext<
  BackendStatusContextValue | undefined
>(undefined);

export function BackendStatusProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const queryClient = useQueryClient();
  // Start optimistic ('online') so we don't fire an extra /api/health Serverless Function
  // on every page load. Real API/GraphQL requests emit offline/online transitions automatically.
  const [status, setStatus] = useState<BackendConnectionState>('online');
  const [isChecking, setIsChecking] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const [lastLatencyMs, setLastLatencyMs] = useState<number | null>(null);
  const [activeApiUrl, setActiveApiUrl] = useState<string>(API_BASE_URL);
  const [hasCustomOverride, setHasCustomOverride] = useState(false);
  const [isUnconfiguredVercel, setIsUnconfiguredVercel] = useState(false);
  const [nextRetryInSec, setNextRetryInSec] = useState(AUTO_RETRY_INTERVAL_SEC);

  const prevStatusRef = useRef<BackendConnectionState>('online');
  const autoRetryCountRef = useRef(0);
  const lastRecoveryAtRef = useRef(0);

  const syncRuntimeMeta = useCallback(() => {
    setActiveApiUrl(getEffectiveApiBaseUrl());
    setHasCustomOverride(Boolean(getRuntimeApiBaseUrl()));
    setIsUnconfiguredVercel(isLikelyVercelWithoutBackend());
  }, []);

  const handleTransition = useCallback(
    (next: BackendConnectionState, reason?: string) => {
      const prev = prevStatusRef.current;
      prevStatusRef.current = next;
      setStatus(next);

      if (next === 'online') {
        setLastError(null);
        setNextRetryInSec(AUTO_RETRY_INTERVAL_SEC);
        autoRetryCountRef.current = 0;

        if (prev === 'offline') {
          const now = Date.now();
          if (now - lastRecoveryAtRef.current >= RECOVERY_INVALIDATE_COOLDOWN_MS) {
            lastRecoveryAtRef.current = now;
            toast.success('Đã kết nối lại máy chủ Backend thành công!');
            void queryClient.invalidateQueries();
          }
        }
      } else if (next === 'offline') {
        if (reason) {
          setLastError(reason);
        }
      }
    },
    [queryClient],
  );

  const retryNow = useCallback(async (): Promise<BackendHealthCheckResult> => {
    setIsChecking(true);
    syncRuntimeMeta();
    const res = await checkBackendHealth();
    setLastLatencyMs(res.latencyMs);
    setIsChecking(false);

    if (res.ok) {
      handleTransition('online');
      emitBackendStatusEvent(true);
    } else {
      handleTransition('offline', res.message);
      setNextRetryInSec(AUTO_RETRY_INTERVAL_SEC);
    }
    return res;
  }, [handleTransition, syncRuntimeMeta]);

  useEffect(() => {
    syncRuntimeMeta();
  }, [syncRuntimeMeta]);

  // Listen to real REST / GraphQL request status events
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onStatusEvent = (event: Event) => {
      const detail = (event as CustomEvent<BackendStatusEventDetail>).detail;
      if (!detail) return;
      syncRuntimeMeta();
      if (detail.online) {
        handleTransition('online');
      } else {
        handleTransition('offline', detail.reason);
      }
    };
    window.addEventListener(BACKEND_STATUS_EVENT, onStatusEvent);
    return () =>
      window.removeEventListener(BACKEND_STATUS_EVENT, onStatusEvent);
  }, [handleTransition, syncRuntimeMeta]);

  // Bounded auto-retry while offline (max 4 retries every 30s so idle tabs never burn Vercel quota)
  useEffect(() => {
    if (status !== 'offline') return;

    const timer = window.setInterval(() => {
      if (autoRetryCountRef.current >= MAX_AUTO_RETRIES) {
        return;
      }
      setNextRetryInSec((prev) => {
        if (prev <= 1) {
          autoRetryCountRef.current += 1;
          void retryNow();
          return AUTO_RETRY_INTERVAL_SEC;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [status, retryNow]);

  const testApiUrl = useCallback(
    async (url: string): Promise<BackendHealthCheckResult> => {
      return checkBackendHealth(url.trim().replace(/\/+$/, ''));
    },
    [],
  );

  const applyCustomApiUrl = useCallback(
    async (url: string): Promise<BackendHealthCheckResult> => {
      setRuntimeApiBaseUrl(url);
      syncRuntimeMeta();
      const res = await retryNow();
      if (res.ok) {
        await queryClient.invalidateQueries();
      }
      return res;
    },
    [queryClient, retryNow, syncRuntimeMeta],
  );

  const resetApiUrl = useCallback(async (): Promise<BackendHealthCheckResult> => {
    setRuntimeApiBaseUrl(null);
    syncRuntimeMeta();
    const res = await retryNow();
    if (res.ok) {
      await queryClient.invalidateQueries();
    }
    return res;
  }, [queryClient, retryNow, syncRuntimeMeta]);

  return (
    <BackendStatusContext.Provider
      value={{
        status,
        isChecking,
        lastError,
        lastLatencyMs,
        activeApiUrl,
        buildDefaultApiUrl: API_BASE_URL,
        hasCustomOverride,
        isUnconfiguredVercel,
        nextRetryInSec,
        retryNow,
        testApiUrl,
        applyCustomApiUrl,
        resetApiUrl,
      }}
    >
      {children}
    </BackendStatusContext.Provider>
  );
}

export function useBackendStatus() {
  const ctx = useContext(BackendStatusContext);
  if (!ctx) {
    throw new Error(
      'useBackendStatus must be used inside BackendStatusProvider',
    );
  }
  return ctx;
}
