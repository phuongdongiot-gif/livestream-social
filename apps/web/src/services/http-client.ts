import axios from 'axios';
import { captureBrowserException } from '@/lib/sentry';
import type {
  BackendHealthCheckResult,
  BackendStatusEventDetail,
  RuntimeApiUrlValidationResult,
} from '@/types';
import { isBackendUnreachableError, normalizeApiError } from '@/utils/error';

export type {
  BackendHealthCheckResult,
  BackendStatusEventDetail,
  RuntimeApiUrlValidationResult,
};

export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || '').replace(
  /\/$/,
  '',
);

const TOKEN_STORAGE_KEY = 'livestream_contest_token';
const RUNTIME_API_URL_STORAGE_KEY = 'livestream_api_base_url_override';

export const BACKEND_STATUS_EVENT = 'livestream:backend-status';

export function emitBackendStatusEvent(online: boolean, reason?: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<BackendStatusEventDetail>(BACKEND_STATUS_EVENT, {
      detail: { online, reason },
    }),
  );
}

export function validateRuntimeApiUrl(raw: string): RuntimeApiUrlValidationResult {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) {
    return { valid: true, normalized: '' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      error:
        'URL không hợp lệ. Vui lòng nhập đầy đủ (VD: https://api.tenmiencuaban.com hoặc https://xxx.trycloudflare.com).',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      valid: false,
      error: 'Chỉ chấp nhận đường dẫn bắt đầu bằng https:// hoặc http://.',
    };
  }

  let warning: string | undefined;
  if (
    typeof window !== 'undefined' &&
    window.location.protocol === 'https:' &&
    parsed.protocol === 'http:'
  ) {
    warning =
      'Trang web đang chạy HTTPS (Vercel), trình duyệt sẽ chặn gọi API dạng HTTP. Hãy dùng link HTTPS (Cloudflare Tunnel / Render / Railway).';
  }

  return {
    valid: true,
    normalized: parsed.origin + parsed.pathname.replace(/\/+$/, ''),
    warning,
  };
}

export function getRuntimeApiBaseUrl(): string {
  if (typeof window === 'undefined') return '';
  const saved = window.localStorage.getItem(RUNTIME_API_URL_STORAGE_KEY);
  if (!saved) return '';
  const checked = validateRuntimeApiUrl(saved);
  return checked.valid && checked.normalized ? checked.normalized : '';
}

export function setRuntimeApiBaseUrl(url: string | null): void {
  if (typeof window === 'undefined') return;
  if (!url || !url.trim()) {
    window.localStorage.removeItem(RUNTIME_API_URL_STORAGE_KEY);
  } else {
    const checked = validateRuntimeApiUrl(url);
    if (checked.valid && checked.normalized) {
      window.localStorage.setItem(
        RUNTIME_API_URL_STORAGE_KEY,
        checked.normalized,
      );
    }
  }
}

/**
 * Resolves the active Backend API base URL:
 * 1. Runtime override saved by user/admin in localStorage (useful for Vercel + Cloudflare Quick Tunnel)
 * 2. Build-time NEXT_PUBLIC_API_URL (production Vercel -> Cloud/Named Tunnel API)
 * 3. Empty string "" (Same-Origin Next.js Proxy for Local LAN & Docker)
 */
export function getEffectiveApiBaseUrl(): string {
  const runtimeOverride = getRuntimeApiBaseUrl();
  if (runtimeOverride) return runtimeOverride;
  return API_BASE_URL;
}

export function isLikelyVercelWithoutBackend(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  const isLocal =
    host === 'localhost' ||
    host === '127.0.0.1' ||
    /^192\.168\./.test(host) ||
    /^10\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host);
  return !isLocal && !getEffectiveApiBaseUrl();
}

export function resolveAssetUrl(url?: string | null): string {
  if (!url) return '';
  if (
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('data:')
  ) {
    return url;
  }
  const normalized = url.startsWith('/') ? url : `/${url}`;
  const base = getEffectiveApiBaseUrl();
  return base ? `${base}${normalized}` : normalized;
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export async function checkBackendHealth(
  overrideBaseUrl?: string,
): Promise<BackendHealthCheckResult> {
  const base = (
    overrideBaseUrl !== undefined ? overrideBaseUrl : getEffectiveApiBaseUrl()
  ).replace(/\/+$/, '');
  const targetUrl = `${base}/api/health`;
  const start = Date.now();

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 6500);
    const res = await fetch(targetUrl, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    window.clearTimeout(timer);

    const contentType = res.headers.get('content-type') || '';
    const latencyMs = Date.now() - start;

    if (!res.ok || !contentType.includes('application/json')) {
      return {
        ok: false,
        latencyMs,
        targetUrl,
        message:
          res.status === 404
            ? 'Địa chỉ API chưa được cấu hình hoặc máy chủ chưa mở cổng /api/health.'
            : `Máy chủ phản hồi lỗi (HTTP ${res.status}).`,
      };
    }

    return {
      ok: true,
      latencyMs,
      targetUrl,
      message: `Kết nối Backend thành công (${latencyMs}ms).`,
    };
  } catch {
    return {
      ok: false,
      latencyMs: Date.now() - start,
      targetUrl,
      message:
        'Không thể kết nối tới Backend (máy chủ local có thể đang tắt, sai địa chỉ hoặc bị chặn CORS).',
    };
  }
}

export const httpClient = axios.create({
  timeout: 60_000,
});

httpClient.interceptors.request.use((config) => {
  config.baseURL = getEffectiveApiBaseUrl();
  const token = getStoredToken();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

httpClient.interceptors.response.use(
  (response) => {
    emitBackendStatusEvent(true);
    return response;
  },
  (error) => {
    const normalized = normalizeApiError(error);
    const url = String(error?.config?.url || '');
    const isUnconfiguredVercel404 =
      normalized.statusCode === 404 && isLikelyVercelWithoutBackend();

    if (isBackendUnreachableError(normalized) || isUnconfiguredVercel404) {
      emitBackendStatusEvent(false, normalized.message);
    } else if (normalized.statusCode >= 500) {
      captureBrowserException(normalized, {
        endpoint: url,
        method: error?.config?.method,
        statusCode: normalized.statusCode,
      });
    } else if (normalized.statusCode >= 200 && normalized.statusCode < 500) {
      // Backend responded with a valid application-level HTTP code (400/401/403/404/409)
      emitBackendStatusEvent(true);
    }

    if (normalized.statusCode === 401 && typeof window !== 'undefined') {
      const isAuthEndpoint =
        url.includes('/api/auth/login') ||
        url.includes('/api/auth/change-password');
      if (!isAuthEndpoint) {
        setStoredToken(null);
      }
    }
    return Promise.reject(normalized);
  },
);
