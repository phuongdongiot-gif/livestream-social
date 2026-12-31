import { ClientError, GraphQLClient } from 'graphql-request';
import {
  ApiError,
  BACKEND_OFFLINE_MESSAGE,
  isBackendUnreachableError,
} from '@/utils/error';
import {
  emitBackendStatusEvent,
  getEffectiveApiBaseUrl,
  getStoredToken,
  isLikelyVercelWithoutBackend,
  setStoredToken,
} from './http-client';

export function getGraphqlEndpoint(): string {
  const effectiveBase = getEffectiveApiBaseUrl();
  if (effectiveBase) {
    return `${effectiveBase}/graphql`;
  }
  if (typeof window !== 'undefined') {
    return `${window.location.origin}/graphql`;
  }
  return `${(process.env.INTERNAL_API_URL || 'http://127.0.0.1:4000').replace(/\/$/, '')}/graphql`;
}

export async function graphqlRequest<
  TData,
  TVariables extends Record<string, unknown> = Record<string, unknown>,
>(document: string, variables?: TVariables): Promise<TData> {
  const token = getStoredToken();
  const client = new GraphQLClient(getGraphqlEndpoint(), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  try {
    const data = await client.request<TData>(document, variables);
    emitBackendStatusEvent(true);
    return data;
  } catch (err) {
    if (err instanceof ClientError) {
      const httpStatus = err.response.status || 0;
      const hasGraphQLErrors =
        Array.isArray(err.response.errors) && err.response.errors.length > 0;

      // Proxy / Gateway / Unconfigured Vercel HTML error page instead of GraphQL JSON
      if (
        !hasGraphQLErrors &&
        (httpStatus === 0 ||
          httpStatus >= 502 ||
          (httpStatus === 404 && isLikelyVercelWithoutBackend()))
      ) {
        emitBackendStatusEvent(false, BACKEND_OFFLINE_MESSAGE);
        throw new ApiError(httpStatus || 502, BACKEND_OFFLINE_MESSAGE, true);
      }

      emitBackendStatusEvent(true);
      const firstError = err.response.errors?.[0];
      const ext = firstError?.extensions as
        | {
            code?: string;
            originalError?: { statusCode?: number; message?: string | string[] };
          }
        | undefined;

      const statusCode =
        ext?.originalError?.statusCode ??
        (ext?.code === 'UNAUTHENTICATED'
          ? 401
          : ext?.code === 'FORBIDDEN'
            ? 403
            : httpStatus || 400);

      const rawMessage =
        ext?.originalError?.message ??
        firstError?.message ??
        'Đã xảy ra lỗi khi gọi GraphQL API.';

      if (statusCode === 401 && typeof window !== 'undefined') {
        const isLogin = document.includes('mutation Login');
        if (!isLogin) {
          setStoredToken(null);
        }
      }

      throw new ApiError(statusCode, rawMessage, false);
    }

    const unreachable = isBackendUnreachableError(err);
    if (unreachable) {
      emitBackendStatusEvent(false, BACKEND_OFFLINE_MESSAGE);
      throw new ApiError(0, BACKEND_OFFLINE_MESSAGE, true);
    }

    if (err instanceof Error) {
      throw new ApiError(0, err.message, false);
    }
    throw new ApiError(0, BACKEND_OFFLINE_MESSAGE, true);
  }
}
