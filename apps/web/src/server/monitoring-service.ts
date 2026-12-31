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
import { getDbPool } from './db';
import {
  deleteImageKitByUrl,
  isImageKitConfigured,
  uploadImageToImageKit,
} from './imagekit';
import { invalidateSharedRedisCaches } from './redis';
import {
  getRecentVietnamDateKeys,
  getVietnamDateKey,
  getVietnamDayRange,
} from './timezone';

const USD_TO_VND = 25_400;

function toIso(v: unknown): string {
  if (v instanceof Date) return v.toISOString();
  return new Date(String(v)).toISOString();
}

export async function getAiQuotaGuardStatus(): Promise<AiQuotaGuardStatusDto> {
  const pool = getDbPool();
  const cfgRes = await pool.query(
    `SELECT "aiPaused", "aiDailyCallLimit", "aiDailyTokenLimit", "aiMonthlyCostLimitUsd" FROM "ContestConfig" WHERE id = 'default' LIMIT 1`,
  );
  const config = cfgRes.rows[0] ?? {
    aiPaused: false,
    aiDailyCallLimit: 200,
    aiDailyTokenLimit: 500_000,
    aiMonthlyCostLimitUsd: 10,
  };

  const now = new Date();
  const todayRange = getVietnamDayRange(now);
  const monthStartUtc = new Date(
    `${todayRange.dateKey.slice(0, 7)}-01T00:00:00+07:00`,
  );

  const [todayRes, monthRes] = await Promise.all([
    pool.query(
      `SELECT COUNT(*)::int AS calls, COALESCE(SUM("totalTokens"), 0)::bigint AS tokens
       FROM "AiUsageLog"
       WHERE "isMock" = false AND "createdAt" >= $1 AND "createdAt" <= $2`,
      [todayRange.startUtc, todayRange.endUtc],
    ),
    pool.query(
      `SELECT COALESCE(SUM("estimatedCostUsd"), 0)::float AS cost
       FROM "AiUsageLog"
       WHERE "isMock" = false AND "createdAt" >= $1 AND "createdAt" <= $2`,
      [monthStartUtc, now],
    ),
  ]);

  const callsTodayReal = Number(todayRes.rows[0]?.calls ?? 0);
  const tokensTodayReal = Number(todayRes.rows[0]?.tokens ?? 0);
  const costUsdThisMonth = Number(
    Number(monthRes.rows[0]?.cost ?? 0).toFixed(6),
  );

  const aiPaused = Boolean(config.aiPaused);
  const dailyCallLimit = Number(config.aiDailyCallLimit ?? 200);
  const dailyTokenLimit = Number(config.aiDailyTokenLimit ?? 500_000);
  const monthlyCostLimitUsd = Number(config.aiMonthlyCostLimitUsd ?? 10);

  let pauseReasonCode: AiQuotaGuardStatusDto['pauseReasonCode'] = null;
  let pauseReason: string | null = null;
  let autoPausedByLimit = false;

  if (aiPaused) {
    pauseReasonCode = 'MANUAL_PAUSED';
    pauseReason =
      'Admin đang tạm dừng AI Vision thủ công — bài nộp chuyển trực tiếp sang người kiểm.';
  } else if (dailyCallLimit > 0 && callsTodayReal >= dailyCallLimit) {
    pauseReasonCode = 'DAILY_CALL_LIMIT';
    autoPausedByLimit = true;
    pauseReason = `Đã chạm giới hạn lượt gọi AI hôm nay (${callsTodayReal}/${dailyCallLimit} lượt).`;
  } else if (dailyTokenLimit > 0 && tokensTodayReal >= dailyTokenLimit) {
    pauseReasonCode = 'DAILY_TOKEN_LIMIT';
    autoPausedByLimit = true;
    pauseReason = `Đã chạm giới hạn Token AI hôm nay (${tokensTodayReal.toLocaleString('vi-VN')}/${dailyTokenLimit.toLocaleString('vi-VN')} token).`;
  } else if (
    monthlyCostLimitUsd > 0 &&
    costUsdThisMonth >= monthlyCostLimitUsd
  ) {
    pauseReasonCode = 'MONTHLY_COST_LIMIT';
    autoPausedByLimit = true;
    pauseReason = `Đã chạm giới hạn chi phí AI tháng này ($${costUsdThisMonth.toFixed(4)}/$${monthlyCostLimitUsd}).`;
  }

  return {
    aiPaused,
    autoPausedByLimit,
    effectivePaused: aiPaused || autoPausedByLimit,
    pauseReasonCode,
    pauseReason,
    dailyCallLimit,
    dailyTokenLimit,
    monthlyCostLimitUsd,
    callsTodayReal,
    tokensTodayReal,
    costUsdThisMonth,
  };
}

export async function updateAiLimitsServerless(
  input: UpdateAiLimitsInput,
): Promise<AiQuotaGuardStatusDto> {
  const pool = getDbPool();
  const now = new Date();
  await pool.query(
    `
    INSERT INTO "ContestConfig" (
      id, "maxSessionsPerDay", "minDurationMinutes", "submitWindowHours",
      "projectKeywords", "manualReviewAll", "aiPaused", "aiDailyCallLimit",
      "aiDailyTokenLimit", "aiMonthlyCostLimitUsd", "updatedAt"
    ) VALUES ('default', $1, $2, $3, $4::text[], $5, $6, $7, $8, $9, $10)
    ON CONFLICT (id) DO UPDATE SET
      "aiPaused" = EXCLUDED."aiPaused",
      "aiDailyCallLimit" = EXCLUDED."aiDailyCallLimit",
      "aiDailyTokenLimit" = EXCLUDED."aiDailyTokenLimit",
      "aiMonthlyCostLimitUsd" = EXCLUDED."aiMonthlyCostLimitUsd",
      "updatedAt" = EXCLUDED."updatedAt"
    `,
    [
      DEFAULT_MAX_SESSIONS_PER_DAY,
      DEFAULT_MIN_DURATION_MINUTES,
      DEFAULT_SUBMIT_WINDOW_HOURS,
      [...DEFAULT_PROJECT_KEYWORDS],
      DEFAULT_MANUAL_REVIEW_ALL,
      Boolean(input.aiPaused),
      Math.max(0, Math.floor(Number(input.aiDailyCallLimit) || 0)),
      Math.max(0, Math.floor(Number(input.aiDailyTokenLimit) || 0)),
      Math.max(0, Number(input.aiMonthlyCostLimitUsd) || 0),
      now,
    ],
  );
  await invalidateSharedRedisCaches({ contestConfig: true });
  return getAiQuotaGuardStatus();
}

export async function getMonitoringOverview(
  days = 14,
): Promise<ApiUsageOverviewDto> {
  const safeDays = Math.min(30, Math.max(7, days));
  const now = new Date();
  const todayRange = getVietnamDayRange(now);
  const pastKeys = getRecentVietnamDateKeys(safeDays, now);
  const oldestStartUtc = new Date(`${pastKeys[0]}T00:00:00+07:00`);
  const pool = getDbPool();

  const [aiAgg, aiTodayAgg, apiAgg, apiTodayAgg, recentAi, recentApi, aiGuard] =
    await Promise.all([
      pool.query(`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE success = true)::int AS success_cnt,
          COUNT(*) FILTER (WHERE success = false)::int AS error_cnt,
          COUNT(*) FILTER (WHERE "isMock" = true)::int AS mock_cnt,
          COALESCE(SUM("promptTokens"), 0)::bigint AS prompt_tokens,
          COALESCE(SUM("completionTokens"), 0)::bigint AS completion_tokens,
          COALESCE(SUM("totalTokens"), 0)::bigint AS total_tokens,
          COALESCE(SUM("estimatedCostUsd"), 0)::float AS cost_usd,
          COALESCE(AVG("latencyMs"), 0)::float AS avg_ms
        FROM "AiUsageLog"
      `),
      pool.query(
        `
        SELECT
          COUNT(*)::int AS calls,
          COALESCE(SUM("promptTokens"), 0)::bigint AS prompt_tokens,
          COALESCE(SUM("completionTokens"), 0)::bigint AS completion_tokens,
          COALESCE(SUM("totalTokens"), 0)::bigint AS total_tokens,
          COALESCE(SUM("estimatedCostUsd"), 0)::float AS cost_usd
        FROM "AiUsageLog"
        WHERE "createdAt" >= $1 AND "createdAt" <= $2
      `,
        [todayRange.startUtc, todayRange.endUtc],
      ),
      pool.query(`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE "statusCode" >= 400)::int AS errors,
          COALESCE(AVG("durationMs"), 0)::float AS avg_ms
        FROM "ApiRequestLog"
      `),
      pool.query(
        `
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE "statusCode" >= 400)::int AS errors
        FROM "ApiRequestLog"
        WHERE "createdAt" >= $1 AND "createdAt" <= $2
      `,
        [todayRange.startUtc, todayRange.endUtc],
      ),
      pool.query(
        `SELECT "createdAt", "totalTokens" FROM "AiUsageLog" WHERE "createdAt" >= $1`,
        [oldestStartUtc],
      ),
      pool.query(
        `SELECT "createdAt", method, path, operation, "statusCode", "durationMs" FROM "ApiRequestLog" WHERE "createdAt" >= $1`,
        [oldestStartUtc],
      ),
      getAiQuotaGuardStatus(),
    ]);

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

  for (const r of recentAi.rows) {
    const pt = chartMap.get(getVietnamDateKey(new Date(r.createdAt)));
    if (pt) {
      pt.aiCalls += 1;
      pt.aiTokens += Number(r.totalTokens ?? 0);
    }
  }

  const epMap = new Map<
    string,
    { method: string; path: string; count: number; totalMs: number; errorCount: number }
  >();
  for (const r of recentApi.rows) {
    const pt = chartMap.get(getVietnamDateKey(new Date(r.createdAt)));
    const code = Number(r.statusCode ?? 200);
    if (pt) {
      pt.apiRequests += 1;
      if (code >= 400) pt.apiErrors += 1;
    }
    const displayPath = r.operation
      ? `/graphql (${r.operation})`
      : String(r.path || '/').split('?')[0];
    const key = `${r.method} ${displayPath}`;
    const prev = epMap.get(key);
    if (prev) {
      prev.count += 1;
      prev.totalMs += Number(r.durationMs ?? 0);
      if (code >= 400) prev.errorCount += 1;
    } else {
      epMap.set(key, {
        method: r.method,
        path: displayPath,
        count: 1,
        totalMs: Number(r.durationMs ?? 0),
        errorCount: code >= 400 ? 1 : 0,
      });
    }
  }

  const topEndpoints: TopApiEndpointDto[] = Array.from(epMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
    .map((e) => ({
      method: e.method,
      path: e.path,
      count: e.count,
      avgMs: Math.round(e.totalMs / Math.max(1, e.count)),
      errorCount: e.errorCount,
    }));

  const ai = aiAgg.rows[0] ?? {};
  const aiToday = aiTodayAgg.rows[0] ?? {};
  const api = apiAgg.rows[0] ?? {};
  const apiToday = apiTodayAgg.rows[0] ?? {};

  const totalAiCalls = Number(ai.total ?? 0);
  const successCalls = Number(ai.success_cnt ?? 0);
  const mockCallsTotal = Number(ai.mock_cnt ?? 0);
  const totalCostUsd = Number(Number(ai.cost_usd ?? 0).toFixed(6));
  const todayCostUsd = Number(Number(aiToday.cost_usd ?? 0).toFixed(6));
  const totalApiReqs = Number(api.total ?? 0);
  const totalApiErrs = Number(api.errors ?? 0);

  return {
    ai: {
      activeModel: process.env.GEMINI_MODEL || 'gemini-3-flash-preview',
      mockAi: process.env.MOCK_AI === 'true',
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY?.trim()),
      callsToday: Number(aiToday.calls ?? 0),
      totalCalls: totalAiCalls,
      realCallsTotal: Math.max(0, totalAiCalls - mockCallsTotal),
      mockCallsTotal,
      successCalls,
      errorCalls: Number(ai.error_cnt ?? 0),
      successRate:
        totalAiCalls > 0 ? Math.round((successCalls / totalAiCalls) * 100) : 100,
      promptTokensToday: Number(aiToday.prompt_tokens ?? 0),
      completionTokensToday: Number(aiToday.completion_tokens ?? 0),
      totalTokensToday: Number(aiToday.total_tokens ?? 0),
      totalPromptTokens: Number(ai.prompt_tokens ?? 0),
      totalCompletionTokens: Number(ai.completion_tokens ?? 0),
      totalTokens: Number(ai.total_tokens ?? 0),
      estimatedCostUsdToday: todayCostUsd,
      estimatedCostUsdTotal: totalCostUsd,
      estimatedCostVndTotal: Math.round(totalCostUsd * USD_TO_VND),
      avgLatencyMs: Math.round(Number(ai.avg_ms ?? 0)),
    },
    aiGuard,
    api: {
      requestsToday: Number(apiToday.total ?? 0),
      totalRequests: totalApiReqs,
      errorRequestsToday: Number(apiToday.errors ?? 0),
      totalErrorRequests: totalApiErrs,
      errorRate:
        totalApiReqs > 0
          ? Number(((totalApiErrs / totalApiReqs) * 100).toFixed(1))
          : 0,
      avgResponseMs: Math.round(Number(api.avg_ms ?? 0)),
      topEndpoints,
    },
    dailyChart: Array.from(chartMap.values()),
  };
}

export async function getMonitoringAiLogs(params: {
  page?: number;
  pageSize?: number;
  success?: boolean;
}): Promise<PaginatedAiLogsDto> {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 15));
  const pool = getDbPool();
  const where: string[] = [];
  const values: unknown[] = [];

  if (typeof params.success === 'boolean') {
    values.push(params.success);
    where.push(`success = $${values.length}`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const [countRes, rowsRes] = await Promise.all([
    pool.query(`SELECT COUNT(*)::int AS total FROM "AiUsageLog" ${whereSql}`, values),
    pool.query(
      `SELECT * FROM "AiUsageLog" ${whereSql} ORDER BY "createdAt" DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, pageSize, (page - 1) * pageSize],
    ),
  ]);

  return {
    total: Number(countRes.rows[0]?.total ?? 0),
    page,
    pageSize,
    items: rowsRes.rows.map((r) => ({
      id: r.id,
      model: r.model,
      isMock: Boolean(r.isMock),
      success: Boolean(r.success),
      errorMessage: r.errorMessage ?? null,
      promptTokens: Number(r.promptTokens ?? 0),
      completionTokens: Number(r.completionTokens ?? 0),
      totalTokens: Number(r.totalTokens ?? 0),
      estimatedCostUsd: Number(r.estimatedCostUsd ?? 0),
      latencyMs: Number(r.latencyMs ?? 0),
      userId: r.userId ?? null,
      platform: r.platform ?? null,
      createdAt: toIso(r.createdAt),
    })),
  };
}

export async function getMonitoringApiLogs(params: {
  page?: number;
  pageSize?: number;
  method?: string;
  statusGroup?: string;
  search?: string;
}): Promise<PaginatedApiLogsDto> {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 20));
  const pool = getDbPool();
  const where: string[] = [];
  const values: unknown[] = [];

  if (params.method && params.method !== 'ALL') {
    values.push(params.method.toUpperCase());
    where.push(`method = $${values.length}`);
  }
  if (params.statusGroup === '2xx') where.push(`"statusCode" >= 200 AND "statusCode" < 300`);
  else if (params.statusGroup === '4xx') where.push(`"statusCode" >= 400 AND "statusCode" < 500`);
  else if (params.statusGroup === '5xx') where.push(`"statusCode" >= 500`);
  else if (params.statusGroup === 'error') where.push(`"statusCode" >= 400`);

  if (params.search?.trim()) {
    values.push(`%${params.search.trim()}%`);
    const p = `$${values.length}`;
    where.push(`(path ILIKE ${p} OR operation ILIKE ${p} OR "userPhone" ILIKE ${p} OR "errorMessage" ILIKE ${p})`);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [countRes, rowsRes] = await Promise.all([
    pool.query(`SELECT COUNT(*)::int AS total FROM "ApiRequestLog" ${whereSql}`, values),
    pool.query(
      `SELECT * FROM "ApiRequestLog" ${whereSql} ORDER BY "createdAt" DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, pageSize, (page - 1) * pageSize],
    ),
  ]);

  return {
    total: Number(countRes.rows[0]?.total ?? 0),
    page,
    pageSize,
    items: rowsRes.rows.map((r) => ({
      id: r.id,
      method: r.method,
      path: r.path,
      operation: r.operation ?? null,
      statusCode: Number(r.statusCode ?? 200),
      durationMs: Number(r.durationMs ?? 0),
      userId: r.userId ?? null,
      userPhone: r.userPhone ?? null,
      ip: r.ip ?? null,
      userAgent: r.userAgent ?? null,
      errorMessage: r.errorMessage ?? null,
      createdAt: toIso(r.createdAt),
    })),
  };
}

export async function pruneMonitoringLogs(
  olderThanDays: number,
): Promise<PruneLogsResultDto> {
  const safeDays = Math.max(0, Math.min(365, Math.floor(olderThanDays)));
  const pool = getDbPool();
  if (safeDays === 0) {
    const [a, b] = await Promise.all([
      pool.query(`DELETE FROM "ApiRequestLog"`),
      pool.query(`DELETE FROM "AiUsageLog"`),
    ]);
    return { deletedApiLogs: a.rowCount ?? 0, deletedAiLogs: b.rowCount ?? 0 };
  }
  const cutoff = new Date(Date.now() - safeDays * 24 * 60 * 60 * 1000);
  const [a, b] = await Promise.all([
    pool.query(`DELETE FROM "ApiRequestLog" WHERE "createdAt" < $1`, [cutoff]),
    pool.query(`DELETE FROM "AiUsageLog" WHERE "createdAt" < $1`, [cutoff]),
  ]);
  return { deletedApiLogs: a.rowCount ?? 0, deletedAiLogs: b.rowCount ?? 0 };
}

export async function testCloudConnectionsFromVercel(): Promise<ConnectionDiagnosticsDto> {
  const [dbCheck, redisCheck, storageCheck, geminiCheck] = await Promise.all([
    (async (): Promise<ConnectionCheckItemDto> => {
      const start = Date.now();
      try {
        const pool = getDbPool();
        const r = await pool.query(
          `SELECT (SELECT COUNT(*)::int FROM "User") AS users, (SELECT COUNT(*)::int FROM "LiveSubmission") AS subs`,
        );
        const host = new URL(process.env.DATABASE_URL || '').hostname;
        return {
          key: 'database',
          label: 'Neon PostgreSQL (Cloud)',
          status: 'OK',
          latencyMs: Date.now() - start,
          message: 'Kết nối PostgreSQL từ Vercel ổn định (SELECT 1 thành công).',
          details: `${host} • ${r.rows[0].users} tài khoản • ${r.rows[0].subs} bài nộp`,
        };
      } catch (err) {
        return {
          key: 'database',
          label: 'Neon PostgreSQL (Cloud)',
          status: 'ERROR',
          latencyMs: Date.now() - start,
          message: `Lỗi kết nối DB: ${err instanceof Error ? err.message : String(err)}`,
        };
      }
    })(),
    (async (): Promise<ConnectionCheckItemDto> => {
      const start = Date.now();
      const url = process.env.UPSTASH_REDIS_REST_URL?.trim().replace(/\/+$/, '');
      const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
      if (!url || !token) {
        return {
          key: 'redis',
          label: 'Upstash Redis Cache',
          status: 'WARN',
          latencyMs: Date.now() - start,
          message: 'Chưa cấu hình UPSTASH_REDIS_REST_URL trên Vercel.',
        };
      }
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(['PING']),
          signal: AbortSignal.timeout(4000),
        });
        const json = (await res.json()) as { result?: string };
        return {
          key: 'redis',
          label: 'Upstash Redis Cache',
          status: res.ok && json.result === 'PONG' ? 'OK' : 'ERROR',
          latencyMs: Date.now() - start,
          message:
            res.ok && json.result === 'PONG'
              ? 'Kết nối Upstash Redis thành công (PING → PONG).'
              : `Upstash phản hồi lỗi (${res.status}).`,
          details: new URL(url).hostname,
        };
      } catch (err) {
        return {
          key: 'redis',
          label: 'Upstash Redis Cache',
          status: 'ERROR',
          latencyMs: Date.now() - start,
          message: `Lỗi kết nối Upstash: ${err instanceof Error ? err.message : String(err)}`,
        };
      }
    })(),
    (async (): Promise<ConnectionCheckItemDto> => {
      const start = Date.now();
      if (!isImageKitConfigured()) {
        return {
          key: 'storage',
          label: 'Lưu trữ ảnh (ImageKit CDN)',
          status: 'ERROR',
          latencyMs: Date.now() - start,
          message: 'Chưa cấu hình IMAGEKIT_PRIVATE_KEY trên Vercel.',
        };
      }
      try {
        const png = Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
          'base64',
        );
        const up = await uploadImageToImageKit({ buffer: png, folder: '_healthcheck' });
        await deleteImageKitByUrl(up.url);
        return {
          key: 'storage',
          label: 'Lưu trữ ảnh (ImageKit CDN)',
          status: 'OK',
          latencyMs: Date.now() - start,
          message: 'Kiểm tra tải ảnh lên & xóa thử trên ImageKit CDN thành công.',
          details: new URL(up.url).hostname,
        };
      } catch (err) {
        return {
          key: 'storage',
          label: 'Lưu trữ ảnh (ImageKit CDN)',
          status: 'ERROR',
          latencyMs: Date.now() - start,
          message: `Lỗi ImageKit: ${err instanceof Error ? err.message : String(err)}`,
        };
      }
    })(),
    (async (): Promise<ConnectionCheckItemDto> => {
      const start = Date.now();
      const apiKey = process.env.GEMINI_API_KEY?.trim();
      const model = process.env.GEMINI_MODEL || 'gemini-3-flash-preview';
      if (!apiKey) {
        return {
          key: 'gemini',
          label: 'Gemini Vision AI',
          status: 'WARN',
          latencyMs: Date.now() - start,
          message:
            'Đang chạy chế độ Vercel Cloud trực tiếp (chấm tay) — để dùng AI Vision, nối NEXT_PUBLIC_API_URL tới Backend NestJS.',
          details: `Model: ${model}`,
        };
      }
      return {
        key: 'gemini',
        label: 'Gemini Vision AI',
        status: 'OK',
        latencyMs: Date.now() - start,
        message: 'Đã cấu hình GEMINI_API_KEY sẵn sàng.',
        details: `Model: ${model}`,
      };
    })(),
  ]);

  const checks = [dbCheck, redisCheck, storageCheck, geminiCheck];
  const hasError = checks.some((c) => c.status === 'ERROR');
  const hasWarn = checks.some((c) => c.status === 'WARN');

  return {
    overallStatus: hasError ? 'ERROR' : hasWarn ? 'DEGRADED' : 'HEALTHY',
    checkedAt: new Date().toISOString(),
    checks,
  };
}
