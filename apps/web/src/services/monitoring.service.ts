import type {
  AiLogsFilterParams,
  AiQuotaGuardStatusDto,
  ApiLogsFilterParams,
  ApiUsageOverviewDto,
  ConnectionDiagnosticsDto,
  PaginatedAiLogsDto,
  PaginatedApiLogsDto,
  PruneLogsResultDto,
  UpdateAiLimitsInput,
} from '@/types';
import { httpClient } from './http-client';

export type { AiLogsFilterParams, ApiLogsFilterParams };

export const monitoringService = {
  async getOverview(days = 14): Promise<ApiUsageOverviewDto> {
    const { data } = await httpClient.get<ApiUsageOverviewDto>(
      '/api/admin/monitoring/overview',
      { params: { days } },
    );
    return data;
  },

  async getAiLogs(params: AiLogsFilterParams = {}): Promise<PaginatedAiLogsDto> {
    const query: Record<string, string | number> = {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 15,
    };
    if (params.success && params.success !== 'ALL') {
      query.success = params.success;
    }
    const { data } = await httpClient.get<PaginatedAiLogsDto>(
      '/api/admin/monitoring/ai-logs',
      { params: query },
    );
    return data;
  },

  async getApiLogs(
    params: ApiLogsFilterParams = {},
  ): Promise<PaginatedApiLogsDto> {
    const query: Record<string, string | number> = {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 20,
    };
    if (params.method && params.method !== 'ALL') {
      query.method = params.method;
    }
    if (params.statusGroup && params.statusGroup !== 'ALL') {
      query.statusGroup = params.statusGroup;
    }
    if (params.search?.trim()) {
      query.search = params.search.trim();
    }
    const { data } = await httpClient.get<PaginatedApiLogsDto>(
      '/api/admin/monitoring/api-logs',
      { params: query },
    );
    return data;
  },

  async pruneLogs(olderThanDays: number): Promise<PruneLogsResultDto> {
    const { data } = await httpClient.post<PruneLogsResultDto>(
      '/api/admin/monitoring/prune',
      { olderThanDays },
    );
    return data;
  },

  async updateAiLimits(
    payload: UpdateAiLimitsInput,
  ): Promise<AiQuotaGuardStatusDto> {
    const { data } = await httpClient.patch<AiQuotaGuardStatusDto>(
      '/api/admin/monitoring/ai-limits',
      payload,
    );
    return data;
  },

  async testConnections(): Promise<ConnectionDiagnosticsDto> {
    const { data } = await httpClient.post<ConnectionDiagnosticsDto>(
      '/api/admin/monitoring/test-connections',
    );
    return data;
  },
};
