import axios from 'axios';

export class ApiError extends Error {
  statusCode: number;
  details: string[];
  isNetworkError: boolean;

  constructor(
    statusCode: number,
    message: string | string[],
    isNetworkError = false,
  ) {
    const arr = Array.isArray(message) ? message : [message];
    super(arr[0] || 'Đã xảy ra lỗi khi kết nối máy chủ.');
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.details = arr;
    this.isNetworkError = isNetworkError;
  }
}

const OFFLINE_STATUS_CODES = new Set([0, 502, 503, 504, 520, 521, 522, 523, 524, 530]);

export function isBackendUnreachableError(error: unknown): boolean {
  if (error instanceof ApiError) {
    if (error.isNetworkError || OFFLINE_STATUS_CODES.has(error.statusCode)) {
      return true;
    }
    const msg = error.message.toLowerCase();
    return (
      msg.includes('failed to fetch') ||
      msg.includes('network error') ||
      msg.includes('không thể kết nối') ||
      msg.includes('unexpected token') ||
      msg.includes('econnrefused')
    );
  }
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? 0;
    if (OFFLINE_STATUS_CODES.has(status)) return true;
    if (
      error.code === 'ERR_NETWORK' ||
      error.code === 'ECONNABORTED' ||
      error.code === 'ETIMEDOUT'
    ) {
      return true;
    }
  }
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    return (
      msg.includes('failed to fetch') ||
      msg.includes('network error') ||
      msg.includes('load failed') ||
      msg.includes('networkerror') ||
      msg.includes('abort')
    );
  }
  return false;
}

export const BACKEND_OFFLINE_MESSAGE =
  'Không thể kết nối tới máy chủ Backend (máy chủ local có thể đang tắt hoặc mất kết nối). Vui lòng thử lại sau giây lát.';

export function normalizeApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? 0;
    const data = error.response?.data as
      | { message?: string | string[] }
      | string
      | undefined;

    if (OFFLINE_STATUS_CODES.has(status)) {
      return new ApiError(status, BACKEND_OFFLINE_MESSAGE, true);
    }

    // HTML error page returned by proxy/Vercel when backend is not configured
    if (typeof data === 'string' && data.trim().startsWith('<')) {
      return new ApiError(status || 502, BACKEND_OFFLINE_MESSAGE, true);
    }

    if (typeof data === 'object' && data?.message) {
      return new ApiError(status, data.message, false);
    }
    if (status === 401) {
      return new ApiError(
        401,
        'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
        false,
      );
    }
    if (status === 403) {
      return new ApiError(
        403,
        'Bạn không có quyền thực hiện thao tác này.',
        false,
      );
    }
    return new ApiError(status, `Lỗi máy chủ (HTTP ${status}).`, false);
  }
  if (error instanceof Error) {
    const unreachable = isBackendUnreachableError(error);
    return new ApiError(
      0,
      unreachable ? BACKEND_OFFLINE_MESSAGE : error.message,
      unreachable,
    );
  }
  return new ApiError(0, 'Đã xảy ra lỗi không xác định.', false);
}
