import type {
  AdminLiveHoursReportDto,
  AdminOverviewDto,
  AdminReviewInput,
  AiQuotaGuardStatusDto,
  ApiUsageOverviewDto,
  ConnectionDiagnosticsDto,
  ContestConfigDto,
  ContestConfigInput,
  DeleteSubmissionsResult,
  LinkVerificationResultDto,
  LiveHoursPeriod,
  PaginatedAiLogsDto,
  PaginatedApiLogsDto,
  PaginatedResponse,
  PruneLogsResultDto,
  UpdateAiLimitsInput,
} from 'shared';

export type {
  AdminLiveHoursReportDto,
  AdminOverviewDto,
  AdminReviewInput,
  AiQuotaGuardStatusDto,
  ApiUsageOverviewDto,
  ConnectionDiagnosticsDto,
  ContestConfigDto,
  ContestConfigInput,
  DeleteSubmissionsResult,
  LinkVerificationResultDto,
  LiveHoursPeriod,
  PaginatedAiLogsDto,
  PaginatedApiLogsDto,
  PaginatedResponse,
  PruneLogsResultDto,
  UpdateAiLimitsInput,
};

export interface AdminLiveHoursFilterParams {
  period?: LiveHoursPeriod;
  date?: string;
  platform?: string;
  includePending?: boolean;
  search?: string;
}

export interface AdminSubmissionsFilterParams {
  status?: string;
  platform?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface AiLogsFilterParams {
  page?: number;
  pageSize?: number;
  success?: 'ALL' | 'true' | 'false';
}

export interface ApiLogsFilterParams {
  page?: number;
  pageSize?: number;
  method?: string;
  statusGroup?: 'ALL' | '2xx' | '4xx' | '5xx' | 'error';
  search?: string;
}
