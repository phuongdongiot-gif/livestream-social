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

const AUTO_RETRY_INTERVAL_SEC = 15;

const BackendStatusContext = createContext<
  BackendStatusContextValue | undefined
>(undefined);

export function BackendStatusProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<BackendConnectionState>('checking');
  const [isChecking, setIsChecking] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const [lastLatencyMs, setLastLatencyMs] = useState<number | null>(null);
  const [activeApiUrl, setActiveApiUrl] = useState<string>(API_BASE_URL);
  const [hasCustomOverride, setHasCustomOverride] = useState(false);
  const [isUnconfiguredVercel, setIsUnconfiguredVercel] = useState(false);
  const [nextRetryInSec, setNextRetryInSec] = useState(AUTO_RETRY_INTERVAL_SEC);

  const prevStatusRef = useRef<BackendConnectionState>('checking');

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
        if (prev === 'offline') {
          toast.success('Đã kết nối lại máy chủ Backend thành công!');
          void queryClient.invalidateQueries();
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

  // Initial silent health probe on client mount
  useEffect(() => {
    syncRuntimeMeta();
    void retryNow();
  }, [retryNow, syncRuntimeMeta]);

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

  // Auto-retry countdown whenever offline
  useEffect(() => {
    if (status !== 'offline') return;

    const timer = window.setInterval(() => {
      setNextRetryInSec((prev) => {
        if (prev <= 1) {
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
