import { ServerHttpError } from './auth';

export interface RateLimitRule {
  bucket: string;
  limit: number;
  windowSec: number;
}

export const RATE_LIMIT_RULES = {
  AUTH_LOGIN: { bucket: 'auth:login', limit: 15, windowSec: 60 },
  AUTH_REGISTER: { bucket: 'auth:register', limit: 10, windowSec: 60 },
  AUTH_CHANGE_PASSWORD: { bucket: 'auth:chgpwd', limit: 10, windowSec: 60 },
  SUBMISSION_WRITE: { bucket: 'sub:write', limit: 15, windowSec: 60 },
  ADMIN_RESET_PASSWORD: { bucket: 'admin:resetpwd', limit: 15, windowSec: 60 },
  ADMIN_USER_MANAGE: { bucket: 'admin:users', limit: 30, windowSec: 60 },
  GRAPHQL_READ: { bucket: 'gql:read', limit: 80, windowSec: 60 },
} as const satisfies Record<string, RateLimitRule>;

interface MemoryWindowEntry {
  count: number;
  resetAt: number;
}

const localMemoryBuckets = new Map<string, MemoryWindowEntry>();

export function extractClientIp(request: Request): string {
  const xff = request.headers.get('x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const cfIp = request.headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp.slice(0, 64);

  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp.slice(0, 64);

  return 'unknown';
}

async function checkUpstashWindow(
  redisKey: string,
  limit: number,
  windowSec: number,
): Promise<{ allowed: boolean; remaining: number; retryAfterSec: number } | null> {
  const baseUrl = process.env.UPSTASH_REDIS_REST_URL?.trim().replace(/\/+$/, '');
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!baseUrl || !token) return null;

  try {
    const windowMs = windowSec * 1000;
    const res = await fetch(`${baseUrl}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', redisKey],
        ['PEXPIRE', redisKey, windowMs, 'NX'],
        ['PTTL', redisKey],
      ]),
      signal: AbortSignal.timeout(2500),
    });

    if (!res.ok) return null;
    const data = (await res.json()) as Array<{ result?: number }>;
    const count = Number(data?.[0]?.result ?? 1);
    const ttlMs = Number(data?.[2]?.result ?? windowMs);
    const retryAfterSec = Math.max(1, Math.ceil((ttlMs > 0 ? ttlMs : windowMs) / 1000));

    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
      retryAfterSec,
    };
  } catch {
    return null;
  }
}

function checkLocalMemoryWindow(
  key: string,
  limit: number,
  windowSec: number,
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  const windowMs = windowSec * 1000;
  const existing = localMemoryBuckets.get(key);

  if (!existing || existing.resetAt <= now) {
    // Periodic cleanup so memory never grows unbounded
    if (localMemoryBuckets.size > 1000) {
      for (const [k, v] of localMemoryBuckets.entries()) {
        if (v.resetAt <= now) localMemoryBuckets.delete(k);
      }
    }
    localMemoryBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: Math.max(0, limit - 1), retryAfterSec: windowSec };
  }

  existing.count += 1;
  const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  return {
    allowed: existing.count <= limit,
    remaining: Math.max(0, limit - existing.count),
    retryAfterSec,
  };
}

/**
 * Distributed Upstash Redis rate limiter for Vercel Serverless Route Handlers
 * (falls back gracefully to in-memory limiter if Upstash env is unavailable).
 */
export async function enforceRateLimit(
  request: Request,
  rule: RateLimitRule,
  identifierOverride?: string,
): Promise<void> {
  const clientId = (identifierOverride || extractClientIp(request)).replace(
    /[^a-zA-Z0-9.:_-]/g,
    '',
  );
  const redisKey = `lm:rl:${rule.bucket}:${clientId}`;

  const upstashResult = await checkUpstashWindow(
    redisKey,
    rule.limit,
    rule.windowSec,
  );
  const result =
    upstashResult ?? checkLocalMemoryWindow(redisKey, rule.limit, rule.windowSec);

  if (!result.allowed) {
    throw new ServerHttpError(
      429,
      `Bạn thao tác quá nhanh (giới hạn ${rule.limit} lượt/${rule.windowSec}s). Vui lòng thử lại sau ${result.retryAfterSec} giây.`,
      result.retryAfterSec,
    );
  }
}
