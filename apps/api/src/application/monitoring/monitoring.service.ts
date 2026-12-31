import { GoogleGenAI } from '@google/genai';
import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  Optional,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as net from 'net';
import {
  AiQuotaGuardStatusDto,
  ApiUsageOverviewDto,
  ConnectionCheckItemDto,
  ConnectionDiagnosticsDto,
  DailyApiUsagePointDto,
  DEFAULT_MANUAL_REVIEW_ALL,
  DEFAULT_MAX_SESSIONS_PER_DAY,
  DEFAULT_MIN_DURATION_MINUTES,
  DEFAULT_PROJECT_KEYWORDS,
  DEFAULT_SUBMIT_WINDOW_HOURS,
  PaginatedAiLogsDto,
  PaginatedApiLogsDto,
  PruneLogsResultDto,
  TopApiEndpointDto,
  UpdateAiLimitsInput,
} from 'shared';
import { DomainContestConfig } from '../../domain/ports/contest-config-repository.port';
import { STORAGE_SERVICE, StorageService } from '../../domain/storage.port';
import {
  getRecentVietnamDateKeys,
  getVietnamDateKey,
  getVietnamDayRange,
} from '../../domain/timezone.util';
import { CacheService } from '../../infrastructure/cache/cache.service';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import type {
  RecordAiUsageInput,
  RecordApiRequestInput,
} from '../types';

export type { RecordAiUsageInput, RecordApiRequestInput };

// Approximate Gemini Flash pricing (USD per 1M tokens) for cost estimation
const GEMINI_INPUT_USD_PER_1M = 0.5;
const GEMINI_OUTPUT_USD_PER_1M = 3.0;
const USD_TO_VND = 25_400;

const API_LOG_BATCH_SIZE = 25;
const API_LOG_FLUSH_INTERVAL_MS = 4_000;
const API_LOG_MAX_BUFFER_SIZE = 500;

@Injectable()
export class MonitoringService implements OnModuleDestroy {
  private readonly logger = new Logger(MonitoringService.name);
  private readonly pendingApiLogs: Prisma.ApiRequestLogCreateManyInput[] = [];
  private flushTimer: NodeJS.Timeout | null = null;
  private isFlushingLogs = false;

  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(STORAGE_SERVICE)
    private readonly storage?: StorageService,
    @Optional()
    private readonly cache?: CacheService,
  ) {}

  async onModuleDestroy(): Promise<void> {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    await this.flushPendingApiLogs();
  }

  estimateGeminiCostUsd(
    promptTokens: number,
    completionTokens: number,
    isMock: boolean,
  ): number {
    if (isMock) return 0;
    const inputCost = (promptTokens / 1_000_000) * GEMINI_INPUT_USD_PER_1M;
    const outputCost = (completionTokens / 1_000_000) * GEMINI_OUTPUT_USD_PER_1M;
    return Number((inputCost + outputCost).toFixed(6));
  }

  /**
   * High-throughput buffered write for HTTP / GraphQL request telemetry.
   * Coalesces concurrent requests into batch `createMany` inserts so bursts of
   * cached reads never exhaust the Neon PostgreSQL connection pool.
   */
  recordApiRequest(input: RecordApiRequestInput): void {
    // Drop oldest entry if buffer hits hard safety cap during prolonged DB outage
    if (this.pendingApiLogs.length >= API_LOG_MAX_BUFFER_SIZE) {
      this.pendingApiLogs.shift();
    }

    this.pendingApiLogs.push({
      method: input.method.slice(0, 12),
      path: input.path.slice(0, 240),
      operation: input.operation ? input.operation.slice(0, 120) : null,
      statusCode: input.statusCode,
      durationMs: Math.max(0, Math.round(input.durationMs)),
      userId: input.userId ?? null,
      userPhone: input.userPhone ?? null,
      ip: input.ip ? input.ip.slice(0, 64) : null,
      userAgent: input.userAgent ? input.userAgent.slice(0, 240) : null,
      errorMessage: input.errorMessage ? input.errorMessage.slice(0, 500) : null,
      createdAt: new Date(),
    });

    if (this.pendingApiLogs.length >= API_LOG_BATCH_SIZE) {
      void this.flushPendingApiLogs();
      return;
    }

    if (!this.flushTimer) {
      this.flushTimer = setTimeout(() => {
        this.flushTimer = null;
        void this.flushPendingApiLogs();
      }, API_LOG_FLUSH_INTERVAL_MS);
      // Do not keep Jest / Node process alive solely for telemetry timer
      this.flushTimer.unref?.();
    }
  }

  private async flushPendingApiLogs(): Promise<void> {
    if (this.isFlushingLogs || this.pendingApiLogs.length === 0) {
      return;
    }
    this.isFlushingLogs = true;
    try {
      while (this.pendingApiLogs.length > 0) {
        const batch = this.pendingApiLogs.splice(0, API_LOG_BATCH_SIZE * 2);
        await this.prisma.apiRequestLog.createMany({
          data: batch,
        });
      }
    } catch (err) {
      this.logger.warn(`Failed to batch-persist ApiRequestLog: ${String(err)}`);
    } finally {
      this.isFlushingLogs = false;
    }
  }

  /**
   * Persist Gemini AI Vision invocation telemetry (tokens, cost, latency, status).
   */
  async recordAiUsage(input: RecordAiUsageInput): Promise<void> {
    const promptTokens = Math.max(0, Math.round(input.promptTokens ?? 0));
    const completionTokens = Math.max(
      0,
      Math.round(input.completionTokens ?? 0),
    );
    const totalTokens = Math.max(
      promptTokens + completionTokens,
      Math.round(input.totalTokens ?? 0),
    );
    const estimatedCostUsd = this.estimateGeminiCostUsd(
      promptTokens,
      completionTokens,
      input.isMock,
    );

    try {
      await this.prisma.aiUsageLog.create({
        data: {
          model: input.model.slice(0, 80),
          isMock: input.isMock,
          success: input.success,
          errorMessage: input.errorMessage
            ? input.errorMessage.slice(0, 500)
            : null,
          promptTokens,
          completionTokens,
          totalTokens,
          estimatedCostUsd,
          latencyMs: Math.max(0, Math.round(input.latencyMs)),
          userId: input.userId ?? null,
          platform: input.platform ?? null,
        },
      });
    } catch (err) {
      this.logger.warn(`Failed to persist AiUsageLog: ${String(err)}`);
    }
  }

  async getAiQuotaGuardStatus(
    configInput?: Pick<
      DomainContestConfig,
      | 'aiPaused'
      | 'aiDailyCallLimit'
      | 'aiDailyTokenLimit'
      | 'aiMonthlyCostLimitUsd'
    >,
  ): Promise<AiQuotaGuardStatusDto> {
    const config =
      configInput ??
      (await this.prisma.contestConfig.findUnique({
        where: { id: 'default' },
        select: {
          aiPaused: true,
          aiDailyCallLimit: true,
          aiDailyTokenLimit: true,
          aiMonthlyCostLimitUsd: true,
        },
      })) ?? {
        aiPaused: false,
        aiDailyCallLimit: 200,
        aiDailyTokenLimit: 500_000,
        aiMonthlyCostLimitUsd: 10,
      };

    const now = new Date();
    const todayRange = getVietnamDayRange(now);
    const vnDateKey = todayRange.dateKey; // YYYY-MM-DD
    const monthStartUtc = new Date(`${vnDateKey.slice(0, 7)}-01T00:00:00+07:00`);

    const [todayRealAgg, monthRealAgg] = await Promise.all([
      this.prisma.aiUsageLog.aggregate({
        where: {
          isMock: false,
          createdAt: { gte: todayRange.startUtc, lte: todayRange.endUtc },
        },
        _count: { _all: true },
        _sum: { totalTokens: true },
      }),
      this.prisma.aiUsageLog.aggregate({
        where: {
          isMock: false,
          createdAt: { gte: monthStartUtc, lte: now },
        },
        _sum: { estimatedCostUsd: true },
      }),
    ]);

    const callsTodayReal = todayRealAgg._count._all;
    const tokensTodayReal = todayRealAgg._sum.totalTokens ?? 0;
    const costUsdThisMonth = Number(
      (monthRealAgg._sum.estimatedCostUsd ?? 0).toFixed(6),
    );

    let pauseReasonCode: AiQuotaGuardStatusDto['pauseReasonCode'] = null;
    let pauseReason: string | null = null;
    let autoPausedByLimit = false;

    if (config.aiPaused) {
      pauseReasonCode = 'MANUAL_PAUSED';
      pauseReason =
        'Admin đang tạm dừng AI Vision thủ công — bài nộp chuyển trực tiếp sang người kiểm.';
    } else if (
      config.aiDailyCallLimit > 0 &&
      callsTodayReal >= config.aiDailyCallLimit
    ) {
      pauseReasonCode = 'DAILY_CALL_LIMIT';
      autoPausedByLimit = true;
      pauseReason = `Đã chạm giới hạn lượt gọi AI hôm nay (${callsTodayReal}/${config.aiDailyCallLimit} lượt) — tự động tạm dừng AI để người kiểm.`;
    } else if (
      config.aiDailyTokenLimit > 0 &&
      tokensTodayReal >= config.aiDailyTokenLimit
    ) {
      pauseReasonCode = 'DAILY_TOKEN_LIMIT';
      autoPausedByLimit = true;
      pauseReason = `Đã chạm giới hạn Token AI hôm nay (${tokensTodayReal.toLocaleString('vi-VN')}/${config.aiDailyTokenLimit.toLocaleString('vi-VN')} token) — tự động tạm dừng AI để người kiểm.`;
    } else if (
      config.aiMonthlyCostLimitUsd > 0 &&
      costUsdThisMonth >= config.aiMonthlyCostLimitUsd
    ) {
      pauseReasonCode = 'MONTHLY_COST_LIMIT';
      autoPausedByLimit = true;
      pauseReason = `Đã chạm giới hạn chi phí AI tháng này ($${costUsdThisMonth.toFixed(4)}/$${config.aiMonthlyCostLimitUsd}) — tự động tạm dừng AI để người kiểm.`;
    }

    return {
      aiPaused: config.aiPaused,
      autoPausedByLimit,
      effectivePaused: config.aiPaused || autoPausedByLimit,
      pauseReasonCode,
      pauseReason,
      dailyCallLimit: config.aiDailyCallLimit,
      dailyTokenLimit: config.aiDailyTokenLimit,
      monthlyCostLimitUsd: config.aiMonthlyCostLimitUsd,
      callsTodayReal,
      tokensTodayReal,
      costUsdThisMonth,
    };
  }

  async updateAiLimits(
    input: UpdateAiLimitsInput,
  ): Promise<AiQuotaGuardStatusDto> {
    const updated = await this.prisma.contestConfig.upsert({
      where: { id: 'default' },
      update: {
        aiPaused: input.aiPaused,
        aiDailyCallLimit: Math.max(0, Math.floor(input.aiDailyCallLimit)),
        aiDailyTokenLimit: Math.max(0, Math.floor(input.aiDailyTokenLimit)),
        aiMonthlyCostLimitUsd: Math.max(0, Number(input.aiMonthlyCostLimitUsd)),
      },
      create: {
        id: 'default',
        maxSessionsPerDay: DEFAULT_MAX_SESSIONS_PER_DAY,
        minDurationMinutes: DEFAULT_MIN_DURATION_MINUTES,
        submitWindowHours: DEFAULT_SUBMIT_WINDOW_HOURS,
        projectKeywords: [...DEFAULT_PROJECT_KEYWORDS],
        manualReviewAll: DEFAULT_MANUAL_REVIEW_ALL,
        aiPaused: input.aiPaused,
        aiDailyCallLimit: Math.max(0, Math.floor(input.aiDailyCallLimit)),
        aiDailyTokenLimit: Math.max(0, Math.floor(input.aiDailyTokenLimit)),
        aiMonthlyCostLimitUsd: Math.max(0, Number(input.aiMonthlyCostLimitUsd)),
      },
    });

    await this.cache?.invalidateContestConfig();
    this.logger.log(
      `[Task:AiLimits] Updated aiPaused=${updated.aiPaused} dailyCalls=${updated.aiDailyCallLimit} dailyTokens=${updated.aiDailyTokenLimit} monthlyUsd=$${updated.aiMonthlyCostLimitUsd}`,
    );

    return this.getAiQuotaGuardStatus(updated);
  }

  async getUsageOverview(days = 14): Promise<ApiUsageOverviewDto> {
    const safeDays = Math.min(30, Math.max(7, days));
    const now = new Date();
    const todayRange = getVietnamDayRange(now);
    const pastKeys = getRecentVietnamDateKeys(safeDays, now);
    const oldestStartUtc = new Date(`${pastKeys[0]}T00:00:00+07:00`);

    const [
      aiTotalAgg,
      aiTodayAgg,
      aiSuccessCount,
      aiErrorCount,
      aiMockCount,
      apiTotalAgg,
      apiTodayCount,
      apiErrorTotal,
      apiErrorToday,
      recentAiRows,
      recentApiRows,
    ] = await Promise.all([
      this.prisma.aiUsageLog.aggregate({
        _count: { _all: true },
        _sum: {
          promptTokens: true,
          completionTokens: true,
          totalTokens: true,
          estimatedCostUsd: true,
        },
        _avg: { latencyMs: true },
      }),
      this.prisma.aiUsageLog.aggregate({
        where: {
          createdAt: { gte: todayRange.startUtc, lte: todayRange.endUtc },
        },
        _count: { _all: true },
        _sum: {
          promptTokens: true,
          completionTokens: true,
          totalTokens: true,
          estimatedCostUsd: true,
        },
      }),
      this.prisma.aiUsageLog.count({ where: { success: true } }),
      this.prisma.aiUsageLog.count({ where: { success: false } }),
      this.prisma.aiUsageLog.count({ where: { isMock: true } }),
      this.prisma.apiRequestLog.aggregate({
        _count: { _all: true },
        _avg: { durationMs: true },
      }),
      this.prisma.apiRequestLog.count({
        where: {
          createdAt: { gte: todayRange.startUtc, lte: todayRange.endUtc },
        },
      }),
      this.prisma.apiRequestLog.count({
        where: { statusCode: { gte: 400 } },
      }),
      this.prisma.apiRequestLog.count({
        where: {
          statusCode: { gte: 400 },
          createdAt: { gte: todayRange.startUtc, lte: todayRange.endUtc },
        },
      }),
      this.prisma.aiUsageLog.findMany({
        where: { createdAt: { gte: oldestStartUtc } },
        select: { createdAt: true, totalTokens: true },
      }),
      this.prisma.apiRequestLog.findMany({
        where: { createdAt: { gte: oldestStartUtc } },
        select: {
          createdAt: true,
          method: true,
          path: true,
          operation: true,
          statusCode: true,
          durationMs: true,
        },
      }),
    ]);

    // Build 14-day chart keyed by Vietnam calendar date
    const chartMap = new Map<string, DailyApiUsagePointDto>();
    for (const key of pastKeys) {
      chartMap.set(key, {
        date: key,
        apiRequests: 0,
        apiErrors: 0,
        aiCalls: 0,
        aiTokens: 0,
      });
    }

    for (const row of recentAiRows) {
      const key = getVietnamDateKey(row.createdAt);
      const point = chartMap.get(key);
      if (point) {
        point.aiCalls += 1;
        point.aiTokens += row.totalTokens;
      }
    }

    // Aggregate top endpoints from recent window
    const endpointMap = new Map<
      string,
      {
        method: string;
        path: string;
        count: number;
        totalMs: number;
        errorCount: number;
      }
    >();

    for (const row of recentApiRows) {
      const key = getVietnamDateKey(row.createdAt);
      const point = chartMap.get(key);
      if (point) {
        point.apiRequests += 1;
        if (row.statusCode >= 400) {
          point.apiErrors += 1;
        }
      }

      const displayPath = row.operation
        ? `/graphql (${row.operation})`
        : this.normalizePathForGrouping(row.path);
      const epKey = `${row.method} ${displayPath}`;
      const existing = endpointMap.get(epKey);
      if (existing) {
        existing.count += 1;
        existing.totalMs += row.durationMs;
        if (row.statusCode >= 400) existing.errorCount += 1;
      } else {
        endpointMap.set(epKey, {
          method: row.method,
          path: displayPath,
          count: 1,
          totalMs: row.durationMs,
          errorCount: row.statusCode >= 400 ? 1 : 0,
        });
      }
    }

    const topEndpoints: TopApiEndpointDto[] = Array.from(endpointMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 6)
      .map((ep) => ({
        method: ep.method,
        path: ep.path,
        count: ep.count,
        avgMs: Math.round(ep.totalMs / Math.max(1, ep.count)),
        errorCount: ep.errorCount,
      }));

    const totalAiCalls = aiTotalAgg._count._all;
    const totalCostUsd = Number(
      (aiTotalAgg._sum.estimatedCostUsd ?? 0).toFixed(6),
    );
    const todayCostUsd = Number(
      (aiTodayAgg._sum.estimatedCostUsd ?? 0).toFixed(6),
    );
    const totalApiRequests = apiTotalAgg._count._all;
    const aiGuard = await this.getAiQuotaGuardStatus();

    return {
      ai: {
        activeModel: process.env.GEMINI_MODEL || 'gemini-3-flash-preview',
        mockAi: process.env.MOCK_AI === 'true',
        hasGeminiKey: Boolean(process.env.GEMINI_API_KEY?.trim()),
        callsToday: aiTodayAgg._count._all,
        totalCalls: totalAiCalls,
        realCallsTotal: Math.max(0, totalAiCalls - aiMockCount),
        mockCallsTotal: aiMockCount,
        successCalls: aiSuccessCount,
        errorCalls: aiErrorCount,
        successRate:
          totalAiCalls > 0
            ? Math.round((aiSuccessCount / totalAiCalls) * 100)
            : 100,
        promptTokensToday: aiTodayAgg._sum.promptTokens ?? 0,
        completionTokensToday: aiTodayAgg._sum.completionTokens ?? 0,
        totalTokensToday: aiTodayAgg._sum.totalTokens ?? 0,
        totalPromptTokens: aiTotalAgg._sum.promptTokens ?? 0,
        totalCompletionTokens: aiTotalAgg._sum.completionTokens ?? 0,
        totalTokens: aiTotalAgg._sum.totalTokens ?? 0,
        estimatedCostUsdToday: todayCostUsd,
        estimatedCostUsdTotal: totalCostUsd,
        estimatedCostVndTotal: Math.round(totalCostUsd * USD_TO_VND),
        avgLatencyMs: Math.round(aiTotalAgg._avg.latencyMs ?? 0),
      },
      aiGuard,
      api: {
        requestsToday: apiTodayCount,
        totalRequests: totalApiRequests,
        errorRequestsToday: apiErrorToday,
        totalErrorRequests: apiErrorTotal,
        errorRate:
          totalApiRequests > 0
            ? Number(((apiErrorTotal / totalApiRequests) * 100).toFixed(1))
            : 0,
        avgResponseMs: Math.round(apiTotalAgg._avg.durationMs ?? 0),
        topEndpoints,
      },
      dailyChart: Array.from(chartMap.values()),
    };
  }

  async getAiLogs(params: {
    page?: number;
    pageSize?: number;
    success?: boolean;
  }): Promise<PaginatedAiLogsDto> {
    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 15));
    const where: Prisma.AiUsageLogWhereInput = {};
    if (typeof params.success === 'boolean') {
      where.success = params.success;
    }

    const [total, items] = await Promise.all([
      this.prisma.aiUsageLog.count({ where }),
      this.prisma.aiUsageLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      total,
      page,
      pageSize,
      items: items.map((item) => ({
        ...item,
        createdAt: item.createdAt.toISOString(),
      })),
    };
  }

  async getApiLogs(params: {
    page?: number;
    pageSize?: number;
    method?: string;
    statusGroup?: string;
    search?: string;
  }): Promise<PaginatedApiLogsDto> {
    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 20));
    const where: Prisma.ApiRequestLogWhereInput = {};

    if (params.method && params.method !== 'ALL') {
      where.method = params.method.toUpperCase();
    }
    if (params.statusGroup === '2xx') {
      where.statusCode = { gte: 200, lt: 300 };
    } else if (params.statusGroup === '4xx') {
      where.statusCode = { gte: 400, lt: 500 };
    } else if (params.statusGroup === '5xx') {
      where.statusCode = { gte: 500 };
    } else if (params.statusGroup === 'error') {
      where.statusCode = { gte: 400 };
    }

    if (params.search?.trim()) {
      const q = params.search.trim();
      where.OR = [
        { path: { contains: q, mode: 'insensitive' } },
        { operation: { contains: q, mode: 'insensitive' } },
        { userPhone: { contains: q, mode: 'insensitive' } },
        { errorMessage: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [total, items] = await Promise.all([
      this.prisma.apiRequestLog.count({ where }),
      this.prisma.apiRequestLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      total,
      page,
      pageSize,
      items: items.map((item) => ({
        ...item,
        createdAt: item.createdAt.toISOString(),
      })),
    };
  }

  async pruneLogs(olderThanDays: number): Promise<PruneLogsResultDto> {
    const safeDays = Math.max(0, Math.min(365, Math.floor(olderThanDays)));
    if (safeDays === 0) {
      const [apiDel, aiDel] = await Promise.all([
        this.prisma.apiRequestLog.deleteMany(),
        this.prisma.aiUsageLog.deleteMany(),
      ]);
      this.logger.log(
        `[Task:PruneLogs] Cleared ALL logs (api=${apiDel.count}, ai=${aiDel.count})`,
      );
      return { deletedApiLogs: apiDel.count, deletedAiLogs: aiDel.count };
    }

    const cutoff = new Date(Date.now() - safeDays * 24 * 60 * 60 * 1000);
    const [apiDel, aiDel] = await Promise.all([
      this.prisma.apiRequestLog.deleteMany({
        where: { createdAt: { lt: cutoff } },
      }),
      this.prisma.aiUsageLog.deleteMany({
        where: { createdAt: { lt: cutoff } },
      }),
    ]);

    this.logger.log(
      `[Task:PruneLogs] Pruned logs older than ${safeDays}d (api=${apiDel.count}, ai=${aiDel.count})`,
    );
    return { deletedApiLogs: apiDel.count, deletedAiLogs: aiDel.count };
  }

  /**
   * Live end-to-end connection test across PostgreSQL, Redis, Storage, and Gemini AI API.
   */
  async testConnections(): Promise<ConnectionDiagnosticsDto> {
    this.logger.log(
      '[Task:Diagnostics] Starting live connection check (DB, Redis, Storage, Gemini)...',
    );
    const [dbCheck, redisCheck, storageCheck, geminiCheck] = await Promise.all([
      this.checkDatabaseConnection(),
      this.checkRedisConnection(),
      this.checkStorageConnection(),
      this.checkGeminiConnection(),
    ]);

    const checks: ConnectionCheckItemDto[] = [
      dbCheck,
      redisCheck,
      storageCheck,
      geminiCheck,
    ];

    const hasError = checks.some((c) => c.status === 'ERROR');
    const hasWarn = checks.some((c) => c.status === 'WARN');
    const overallStatus = hasError
      ? 'ERROR'
      : hasWarn
        ? 'DEGRADED'
        : 'HEALTHY';

    this.logger.log(
      `[Task:Diagnostics] Result=${overallStatus} | DB=${dbCheck.status}(${dbCheck.latencyMs}ms) Redis=${redisCheck.status}(${redisCheck.latencyMs}ms) Storage=${storageCheck.status}(${storageCheck.latencyMs}ms) Gemini=${geminiCheck.status}(${geminiCheck.latencyMs}ms)`,
    );

    return {
      overallStatus,
      checkedAt: new Date().toISOString(),
      checks,
    };
  }

  private async checkDatabaseConnection(): Promise<ConnectionCheckItemDto> {
    const start = Date.now();
    const dbHost = (() => {
      try {
        return new URL(process.env.DATABASE_URL || '').hostname;
      } catch {
        return 'localhost';
      }
    })();
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      const [users, submissions] = await Promise.all([
        this.prisma.user.count(),
        this.prisma.liveSubmission.count(),
      ]);
      return {
        key: 'database',
        label: dbHost.includes('neon.tech')
          ? 'Neon PostgreSQL (Cloud)'
          : 'PostgreSQL Database',
        status: 'OK',
        latencyMs: Date.now() - start,
        message: 'Kết nối PostgreSQL ổn định (SELECT 1 thành công).',
        details: `${dbHost} • ${users} tài khoản • ${submissions} bài nộp`,
      };
    } catch (err) {
      return {
        key: 'database',
        label: 'PostgreSQL Database',
        status: 'ERROR',
        latencyMs: Date.now() - start,
        message: `Lỗi kết nối Database: ${err instanceof Error ? err.message : String(err)}`,
        details: dbHost,
      };
    }
  }

  private async checkRedisConnection(): Promise<ConnectionCheckItemDto> {
    if (this.cache?.isUpstashEnabled()) {
      const pingRes = await this.cache.ping();
      return {
        key: 'redis',
        label: 'Upstash Redis Cache',
        status: pingRes.ok ? 'OK' : 'ERROR',
        latencyMs: pingRes.latencyMs,
        message: pingRes.message,
        details: pingRes.details,
      };
    }

    const start = Date.now();
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
    let host = 'localhost';
    let port = 6379;
    let password: string | null = null;
    try {
      const parsed = new URL(redisUrl);
      host = parsed.hostname || 'localhost';
      port = parsed.port ? Number.parseInt(parsed.port, 10) : 6379;
      password = parsed.password ? decodeURIComponent(parsed.password) : null;
    } catch {
      // fallback default host/port
    }

    return new Promise<ConnectionCheckItemDto>((resolve) => {
      const socket = net.createConnection({ host, port });
      let settled = false;
      let buffer = '';

      const finish = (item: ConnectionCheckItemDto) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        resolve(item);
      };

      socket.setTimeout(2500);
      socket.on('timeout', () => {
        finish({
          key: 'redis',
          label: 'Redis Cache',
          status: 'WARN',
          latencyMs: Date.now() - start,
          message: `Redis (${host}:${port}) không phản hồi trong 2.5s.`,
        });
      });

      socket.on('error', (err) => {
        finish({
          key: 'redis',
          label: 'Redis Cache',
          status: 'WARN',
          latencyMs: Date.now() - start,
          message: `Không kết nối được Redis (${host}:${port}): ${err.message}`,
        });
      });

      socket.on('connect', () => {
        if (password) {
          socket.write(
            `*2\r\n$4\r\nAUTH\r\n$${Buffer.byteLength(password)}\r\n${password}\r\n*1\r\n$4\r\nPING\r\n`,
          );
        } else {
          socket.write('*1\r\n$4\r\nPING\r\n');
        }
      });

      socket.on('data', (chunk) => {
        buffer += chunk.toString('utf8');
        if (buffer.includes('+PONG')) {
          finish({
            key: 'redis',
            label: 'Redis Cache',
            status: 'OK',
            latencyMs: Date.now() - start,
            message: 'Kết nối Redis thành công (PING → PONG).',
            details: `${host}:${port}`,
          });
        } else if (buffer.startsWith('-')) {
          finish({
            key: 'redis',
            label: 'Redis Cache',
            status: 'ERROR',
            latencyMs: Date.now() - start,
            message: `Redis từ chối kết nối: ${buffer.trim()}`,
          });
        }
      });
    });
  }

  private async checkStorageConnection(): Promise<ConnectionCheckItemDto> {
    const start = Date.now();
    const driver = (process.env.STORAGE_DRIVER || 'local').toUpperCase();
    if (!this.storage) {
      return {
        key: 'storage',
        label: `Lưu trữ ảnh (${driver})`,
        status: 'ERROR',
        latencyMs: Date.now() - start,
        message: 'StorageService chưa được khởi tạo.',
      };
    }

    try {
      // Valid 1x1 transparent PNG so CDN image pipelines (ImageKit/S3/Local) accept and serve it cleanly
      const probePayload = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        'base64',
      );
      const uploaded = await this.storage.upload({
        buffer: probePayload,
        originalName: 'health-probe.png',
        mimeType: 'image/png',
        folder: '_healthcheck',
      });
      const readBack = await this.storage.readBuffer(uploaded.key);
      await this.storage.delete(uploaded.key);

      const isImageKit = driver === 'IMAGEKIT';
      if (readBack.buffer.length === 0 || (!isImageKit && !readBack.buffer.equals(probePayload))) {
        throw new Error('Nội dung đọc lại không khớp dữ liệu ghi thử');
      }

      const hostHint = (() => {
        try {
          return uploaded.url.startsWith('http')
            ? ` • ${new URL(uploaded.url).hostname}`
            : '';
        } catch {
          return '';
        }
      })();

      return {
        key: 'storage',
        label: isImageKit ? 'Lưu trữ ảnh (ImageKit CDN)' : `Lưu trữ ảnh (${driver})`,
        status: 'OK',
        latencyMs: Date.now() - start,
        message: 'Kiểm tra ghi → đọc → xóa file minh chứng thành công.',
        details: `Driver: ${driver}${hostHint}`,
      };
    } catch (err) {
      return {
        key: 'storage',
        label: `Lưu trữ ảnh (${driver})`,
        status: 'ERROR',
        latencyMs: Date.now() - start,
        message: `Lỗi ghi/đọc Storage: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  }

  private async checkGeminiConnection(): Promise<ConnectionCheckItemDto> {
    const start = Date.now();
    const model = process.env.GEMINI_MODEL || 'gemini-3-flash-preview';
    const isMock = process.env.MOCK_AI === 'true';
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    const guard = await this.getAiQuotaGuardStatus();

    if (isMock) {
      return {
        key: 'gemini',
        label: 'Gemini Vision AI',
        status: 'WARN',
        latencyMs: Date.now() - start,
        message: 'Hệ thống đang chạy ở chế độ MOCK_AI=true (không gọi API thật).',
        details: `Model cấu hình: ${model}`,
      };
    }

    if (!apiKey) {
      return {
        key: 'gemini',
        label: 'Gemini Vision AI',
        status: 'ERROR',
        latencyMs: Date.now() - start,
        message: 'Thiếu biến môi trường GEMINI_API_KEY.',
        details: `Model cấu hình: ${model}`,
      };
    }

    try {
      const ai = new GoogleGenAI({ apiKey });
      const res = await ai.models.generateContent({
        model,
        contents: 'Reply with OK',
        config: {
          maxOutputTokens: 8,
          temperature: 0,
        },
      });
      const text = (res.text || '').trim();
      const tokens = res.usageMetadata?.totalTokenCount ?? 0;
      const pauseNote = guard.effectivePaused
        ? ' (Lưu ý: AI đang TẠM DỪNG bởi bộ bảo vệ hạn mức)'
        : '';

      return {
        key: 'gemini',
        label: 'Gemini Vision AI',
        status: guard.effectivePaused ? 'WARN' : 'OK',
        latencyMs: Date.now() - start,
        message: `Kết nối Gemini API thành công ("${text || 'OK'}")${pauseNote}.`,
        details: `Model: ${model} • Ping: ${tokens} tokens`,
      };
    } catch (err) {
      return {
        key: 'gemini',
        label: 'Gemini Vision AI',
        status: 'ERROR',
        latencyMs: Date.now() - start,
        message: `Gemini API lỗi: ${err instanceof Error ? err.message : String(err)}`,
        details: `Model: ${model}`,
      };
    }
  }

  private normalizePathForGrouping(rawPath: string): string {
    const clean = rawPath.split('?')[0];
    // Collapse CUIDs / long alphanumeric IDs into :id for readable top-endpoint grouping
    return clean.replace(/\/c[a-z0-9]{20,}/gi, '/:id');
  }
}
