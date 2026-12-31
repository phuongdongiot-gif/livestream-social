export type BackendConnectionState = 'checking' | 'online' | 'offline';

export interface BackendStatusEventDetail {
  online: boolean;
  reason?: string;
}

export interface BackendHealthCheckResult {
  ok: boolean;
  latencyMs: number;
  targetUrl: string;
  message: string;
}

export interface RuntimeApiUrlValidationResult {
  valid: boolean;
  normalized?: string;
  error?: string;
  warning?: string;
}

export interface BackendStatusContextValue {
  status: BackendConnectionState;
  isChecking: boolean;
  lastError: string | null;
  lastLatencyMs: number | null;
  activeApiUrl: string;
  buildDefaultApiUrl: string;
  hasCustomOverride: boolean;
  isUnconfiguredVercel: boolean;
  nextRetryInSec: number;
  retryNow: () => Promise<BackendHealthCheckResult>;
  testApiUrl: (url: string) => Promise<BackendHealthCheckResult>;
  applyCustomApiUrl: (url: string) => Promise<BackendHealthCheckResult>;
  resetApiUrl: () => Promise<BackendHealthCheckResult>;
}
