import { Injectable, Logger } from '@nestjs/common';
import { getVietnamDateKey } from '../../domain/timezone.util';

interface MemoryEntry {
  value: string;
  expiresAt: number;
}

export interface CachePingResult {
  driver: 'UPSTASH_REST' | 'MEMORY';
  ok: boolean;
  latencyMs: number;
  message: string;
  details: string;
}

const LEADERBOARD_PERIODS = ['day', 'week', 'all'] as const;
const LEADERBOARD_PLATFORMS = ['ALL', 'TIKTOK', 'FACEBOOK'] as const;

@Injectable()
export class CacheService {
  private readonly logger = new Logger(CacheService.name);
  private readonly memoryL1 = new Map<string, MemoryEntry>();
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private readonly keyPrefix = 'lm:';
  private readonly l1MaxTtlMs = 10_000;
  private readonly l1MaxEntries = 1_500;

  private get upstashUrl(): string | null {
    // Keep Jest E2E tests isolated in memory so automated tests never touch live Upstash keys
    if (process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID) {
      return null;
    }
    const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
    return url ? url.replace(/\/$/, '') : null;
  }

  private get upstashToken(): string | null {
    const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
    return token || null;
  }

  isUpstashEnabled(): boolean {
    return Boolean(this.upstashUrl && this.upstashToken);
  }

  async get<T>(key: string): Promise<T | null> {
    const fullKey = this.withPrefix(key);

    // 1. Check short-lived L1 memory cache (capped at 5s when Upstash is enabled to stay consistent across instances)
    const mem = this.memoryL1.get(fullKey);
    if (mem) {
      if (Date.now() <= mem.expiresAt) {
        try {
          return JSON.parse(mem.value) as T;
        } catch {
          this.memoryL1.delete(fullKey);
        }
      } else {
        this.memoryL1.delete(fullKey);
      }
    }

    // 2. Check L2 Upstash Redis REST
    if (!this.isUpstashEnabled()) {
      return null;
    }

    try {
      const res = await this.upstashCommand<string | null>(['GET', fullKey]);
      if (res === null || res === undefined) return null;
      const parsed = JSON.parse(res) as T;
      // Warm L1 for 10 seconds to absorb concurrent bursts without hitting Upstash repeatedly
      this.setMemoryL1(fullKey, res, this.l1MaxTtlMs);
      return parsed;
    } catch (err) {
      this.logger.warn(`Upstash GET "${fullKey}" fallback: ${String(err)}`);
      return null;
    }
  }

  /**
   * Single-flight cache read-through (prevents Cache Stampede / Thundering Herd).
   * When N concurrent requests miss cache for the same key, only 1 executes `loader()`
   * while the other N-1 await the exact same in-flight Promise.
   */
  async getOrSet<T>(
    key: string,
    ttlSeconds: number,
    loader: () => Promise<T>,
    isValid?: (cached: T) => boolean,
  ): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null && (!isValid || isValid(cached))) {
      return cached;
    }

    const fullKey = this.withPrefix(key);
    const pending = this.inFlight.get(fullKey) as Promise<T> | undefined;
    if (pending) {
      return pending;
    }

    const promise = (async () => {
      try {
        const fresh = await loader();
        if (fresh !== null && fresh !== undefined) {
          await this.set<T>(key, fresh, ttlSeconds);
        }
        return fresh;
      } finally {
        this.inFlight.delete(fullKey);
      }
    })();

    this.inFlight.set(fullKey, promise);
    return promise;
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    const fullKey = this.withPrefix(key);
    const serialized = JSON.stringify(value);
    const safeTtl = Math.max(1, Math.floor(ttlSeconds));

    const l1TtlMs = this.isUpstashEnabled()
      ? Math.min(safeTtl * 1000, this.l1MaxTtlMs)
      : safeTtl * 1000;
    this.setMemoryL1(fullKey, serialized, l1TtlMs);

    if (!this.isUpstashEnabled()) return;

    try {
      await this.upstashCommand(['SET', fullKey, serialized, 'EX', String(safeTtl)]);
    } catch (err) {
      this.logger.warn(`Upstash SET "${fullKey}" failed: ${String(err)}`);
    }
  }

  async del(...keys: string[]): Promise<void> {
    if (keys.length === 0) return;
    const fullKeys = keys.map((k) => this.withPrefix(k));
    for (const k of fullKeys) {
      this.memoryL1.delete(k);
    }

    if (!this.isUpstashEnabled()) return;

    try {
      await this.upstashCommand(['DEL', ...fullKeys]);
    } catch (err) {
      this.logger.warn(`Upstash DEL failed: ${String(err)}`);
    }
  }

  /**
   * Synchronously invalidates all Leaderboard keys for today & yesterday (handles midnight edge)
   * across all periods and platforms.
   */
  async invalidateLeaderboard(): Promise<void> {
    this.clearMemoryByPrefix('lb:');
    const now = new Date();
    const todayKey = getVietnamDateKey(now);
    const yesterdayKey = getVietnamDateKey(
      new Date(now.getTime() - 24 * 60 * 60 * 1000),
    );

    const keys: string[] = [];
    for (const dateKey of [todayKey, yesterdayKey]) {
      for (const period of LEADERBOARD_PERIODS) {
        for (const platform of LEADERBOARD_PLATFORMS) {
          keys.push(`lb:${period}:${dateKey}:${platform}`);
        }
      }
    }
    await this.del(...keys);
    this.logger.log(
      `[Task:Cache] Invalidated Leaderboard cache (${keys.length} keys • ${this.isUpstashEnabled() ? 'Upstash+L1' : 'L1'})`,
    );
  }

  /**
   * Synchronously invalidates Admin Dashboard overview cache for today & yesterday.
   */
  async invalidateAdminOverview(): Promise<void> {
    this.clearMemoryByPrefix('admin:overview:');
    const now = new Date();
    const todayKey = getVietnamDateKey(now);
    const yesterdayKey = getVietnamDateKey(
      new Date(now.getTime() - 24 * 60 * 60 * 1000),
    );
    await this.del(
      `admin:overview:${todayKey}`,
      `admin:overview:${yesterdayKey}`,
    );
    this.logger.log(
      `[Task:Cache] Invalidated Admin Overview cache (${this.isUpstashEnabled() ? 'Upstash+L1' : 'L1'})`,
    );
  }

  /**
   * Synchronously invalidates ContestConfig & AI limits cache.
   */
  async invalidateContestConfig(): Promise<void> {
    await this.del('config:default');
    this.logger.log(
      `[Task:Cache] Invalidated ContestConfig cache (${this.isUpstashEnabled() ? 'Upstash+L1' : 'L1'})`,
    );
  }

  /**
   * Synchronously invalidates cached JWT user record so password/role/deletion changes take effect immediately.
   */
  async invalidateAuthUser(userId: string): Promise<void> {
    if (!userId) return;
    await this.del(`auth:user:${userId}`);
  }

  /**
   * Synchronously invalidates cached summary pHash list on new proof upload or deletion.
   */
  async invalidateSummaryPhashes(): Promise<void> {
    await this.del('submissions:phashes');
  }

  async ping(): Promise<CachePingResult> {
    const start = Date.now();
    if (!this.isUpstashEnabled()) {
      return {
        driver: 'MEMORY',
        ok: true,
        latencyMs: Date.now() - start,
        message: 'Đang dùng bộ nhớ đệm cục bộ (Upstash Redis chưa cấu hình).',
        details: 'In-Memory L1',
      };
    }

    const host = (() => {
      try {
        return new URL(this.upstashUrl!).hostname;
      } catch {
        return 'upstash.io';
      }
    })();

    try {
      const probeKey = this.withPrefix(`health:probe:${Date.now()}`);
      const results = await this.upstashPipeline([
        ['PING'],
        ['SET', probeKey, 'ok', 'EX', '15'],
        ['GET', probeKey],
        ['DEL', probeKey],
      ]);
      const pong = results?.[0]?.result;
      const readBack = results?.[2]?.result;
      if (pong !== 'PONG' || readBack !== 'ok') {
        throw new Error(`Phản hồi bất thường từ Upstash (PING=${String(pong)})`);
      }

      return {
        driver: 'UPSTASH_REST',
        ok: true,
        latencyMs: Date.now() - start,
        message: 'Kết nối Upstash Redis thành công (PING → PONG, SET/GET/DEL OK).',
        details: host,
      };
    } catch (err) {
      return {
        driver: 'UPSTASH_REST',
        ok: false,
        latencyMs: Date.now() - start,
        message: `Lỗi kết nối Upstash Redis: ${err instanceof Error ? err.message : String(err)}`,
        details: host,
      };
    }
  }

  private setMemoryL1(fullKey: string, value: string, ttlMs: number): void {
    if (this.memoryL1.size >= this.l1MaxEntries) {
      const now = Date.now();
      for (const [k, entry] of this.memoryL1.entries()) {
        if (entry.expiresAt <= now) {
          this.memoryL1.delete(k);
        }
      }
      if (this.memoryL1.size >= this.l1MaxEntries) {
        const oldestKey = this.memoryL1.keys().next().value;
        if (oldestKey) this.memoryL1.delete(oldestKey);
      }
    }
    this.memoryL1.set(fullKey, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }

  private clearMemoryByPrefix(subPrefix: string): void {
    const fullPrefix = this.withPrefix(subPrefix);
    for (const key of this.memoryL1.keys()) {
      if (key.startsWith(fullPrefix)) {
        this.memoryL1.delete(key);
      }
    }
  }

  private withPrefix(key: string): string {
    return key.startsWith(this.keyPrefix) ? key : `${this.keyPrefix}${key}`;
  }

  private async upstashCommand<T = unknown>(command: string[]): Promise<T> {
    const url = this.upstashUrl!;
    const token = this.upstashToken!;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(command),
      signal: AbortSignal.timeout(4000),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status} ${body.slice(0, 120)}`);
    }

    const json = (await res.json()) as { result?: T; error?: string };
    if (json.error) {
      throw new Error(json.error);
    }
    return json.result as T;
  }

  private async upstashPipeline(
    commands: string[][],
  ): Promise<Array<{ result?: unknown; error?: string }>> {
    const url = `${this.upstashUrl!}/pipeline`;
    const token = this.upstashToken!;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(commands),
      signal: AbortSignal.timeout(4500),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status} ${body.slice(0, 120)}`);
    }

    return (await res.json()) as Array<{ result?: unknown; error?: string }>;
  }
}
