import { z } from 'zod';
import { VALIDATION_LIMITS } from '../constants';

export const updateAiLimitsSchema = z.object({
  aiPaused: z.boolean(),
  aiDailyCallLimit: z.coerce
    .number()
    .int()
    .min(0)
    .max(VALIDATION_LIMITS.AI_DAILY_CALL_LIMIT_MAX),
  aiDailyTokenLimit: z.coerce
    .number()
    .int()
    .min(0)
    .max(VALIDATION_LIMITS.AI_DAILY_TOKEN_LIMIT_MAX),
  aiMonthlyCostLimitUsd: z.coerce
    .number()
    .min(0)
    .max(VALIDATION_LIMITS.AI_MONTHLY_COST_LIMIT_USD_MAX),
});

export const pruneLogsSchema = z.object({
  olderThanDays: z.coerce
    .number()
    .int()
    .min(0)
    .max(VALIDATION_LIMITS.PRUNE_LOGS_DAYS_MAX),
});

export type UpdateAiLimitsInput = z.infer<typeof updateAiLimitsSchema>;
export type PruneLogsInput = z.infer<typeof pruneLogsSchema>;

export interface TopApiEndpointDto {
  method: string;
  path: string;
  count: number;
  avgMs: number;
  errorCount: number;
}

export interface DailyApiUsagePointDto {
  date: string;
  apiRequests: number;
  apiErrors: number;
  aiCalls: number;
  aiTokens: number;
}

export interface AiUsageSummaryDto {
  activeModel: string;
  mockAi: boolean;
  hasGeminiKey: boolean;
  callsToday: number;
  totalCalls: number;
  realCallsTotal: number;
  mockCallsTotal: number;
  successCalls: number;
  errorCalls: number;
  successRate: number;
  promptTokensToday: number;
  completionTokensToday: number;
  totalTokensToday: number;
  totalPromptTokens: number;
  totalCompletionTokens: number;
  totalTokens: number;
  estimatedCostUsdToday: number;
  estimatedCostUsdTotal: number;
  estimatedCostVndTotal: number;
  avgLatencyMs: number;
}

export interface ApiTrafficSummaryDto {
  requestsToday: number;
  totalRequests: number;
  errorRequestsToday: number;
  totalErrorRequests: number;
  errorRate: number;
  avgResponseMs: number;
  topEndpoints: TopApiEndpointDto[];
}

export interface AiQuotaGuardStatusDto {
  aiPaused: boolean;
  autoPausedByLimit: boolean;
  effectivePaused: boolean;
  pauseReasonCode:
    | 'MANUAL_PAUSED'
    | 'DAILY_CALL_LIMIT'
    | 'DAILY_TOKEN_LIMIT'
    | 'MONTHLY_COST_LIMIT'
    | null;
  pauseReason: string | null;
  dailyCallLimit: number;
  dailyTokenLimit: number;
  monthlyCostLimitUsd: number;
  callsTodayReal: number;
  tokensTodayReal: number;
  costUsdThisMonth: number;
}

export interface ApiUsageOverviewDto {
  ai: AiUsageSummaryDto;
  aiGuard: AiQuotaGuardStatusDto;
  api: ApiTrafficSummaryDto;
  dailyChart: DailyApiUsagePointDto[];
}

export interface AiUsageLogDto {
  id: string;
  model: string;
  isMock: boolean;
  success: boolean;
  errorMessage: string | null;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  latencyMs: number;
  userId: string | null;
  platform: string | null;
  createdAt: string;
}

export interface ApiRequestLogDto {
  id: string;
  method: string;
  path: string;
  operation: string | null;
  statusCode: number;
  durationMs: number;
  userId: string | null;
  userPhone: string | null;
  ip: string | null;
  userAgent: string | null;
  errorMessage: string | null;
  createdAt: string;
}

export interface PaginatedAiLogsDto {
  items: AiUsageLogDto[];
  total: number;
  page: number;
  pageSize: number;
}

export interface PaginatedApiLogsDto {
  items: ApiRequestLogDto[];
  total: number;
  page: number;
  pageSize: number;
}

export interface PruneLogsResultDto {
  deletedApiLogs: number;
  deletedAiLogs: number;
}

export interface ConnectionCheckItemDto {
  key: 'database' | 'redis' | 'storage' | 'gemini';
  label: string;
  status: 'OK' | 'WARN' | 'ERROR';
  latencyMs: number;
  message: string;
  details?: string;
}

export interface ConnectionDiagnosticsDto {
  overallStatus: 'HEALTHY' | 'DEGRADED' | 'ERROR';
  checkedAt: string;
  checks: ConnectionCheckItemDto[];
}
