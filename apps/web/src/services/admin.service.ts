import {
  AdminCreateUserInput,
  AdminDeleteUserResultDto,
  AdminLiveHoursFilterParams,
  AdminLiveHoursReportDto,
  AdminOverviewDto,
  AdminResetPasswordInput,
  AdminResetPasswordResultDto,
  AdminReviewInput,
  AdminSubmissionsFilterParams,
  AdminUpdateUserInput,
  AdminUserListItemDto,
  ContestConfigDto,
  ContestConfigInput,
  DeleteSubmissionsResult,
  LinkVerificationResultDto,
  PaginatedResponse,
  SubmissionDto,
  UserRole,
} from '@/types';
import { graphqlRequest } from './graphql-client';
import {
  ADMIN_OVERVIEW_QUERY,
  ADMIN_SUBMISSION_DETAIL_QUERY,
  ADMIN_SUBMISSIONS_QUERY,
  CONTEST_CONFIG_QUERY,
  DELETE_SUBMISSIONS_MUTATION,
  REVIEW_SUBMISSION_MUTATION,
  UPDATE_CONTEST_CONFIG_MUTATION,
} from './graphql-operations';
import { httpClient } from './http-client';

export type { AdminLiveHoursFilterParams, AdminSubmissionsFilterParams };

function cleanFilterParams(params: AdminSubmissionsFilterParams) {
  const cleaned: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '' && v !== 'ALL') {
      cleaned[k] = v;
    }
  }
  return cleaned;
}

export const adminService = {
  async getOverview(): Promise<AdminOverviewDto> {
    const data = await graphqlRequest<{ adminOverview: AdminOverviewDto }>(
      ADMIN_OVERVIEW_QUERY,
    );
    return data.adminOverview;
  },

  async getSubmissions(
    params: AdminSubmissionsFilterParams,
  ): Promise<PaginatedResponse<SubmissionDto>> {
    const data = await graphqlRequest<{
      adminSubmissions: PaginatedResponse<SubmissionDto>;
    }>(ADMIN_SUBMISSIONS_QUERY, {
      filter: cleanFilterParams(params),
    });
    return data.adminSubmissions;
  },

  async getSubmissionById(id: string): Promise<SubmissionDto> {
    const data = await graphqlRequest<{ adminSubmission: SubmissionDto }>(
      ADMIN_SUBMISSION_DETAIL_QUERY,
      { id },
    );
    return data.adminSubmission;
  },

  async reviewSubmission(
    id: string,
    payload: AdminReviewInput,
  ): Promise<SubmissionDto> {
    const data = await graphqlRequest<{ reviewSubmission: SubmissionDto }>(
      REVIEW_SUBMISSION_MUTATION,
      { id, input: payload },
    );
    return data.reviewSubmission;
  },

  /**
   * Binary styled Excel (.xlsx) or UTF-8 BOM CSV file stream stays on REST (/api/admin/submissions/export).
   */
  async exportSubmissionsCsv(
    params: Omit<AdminSubmissionsFilterParams, 'page' | 'pageSize'> & {
      format?: 'xlsx' | 'csv';
    },
  ): Promise<Blob> {
    const { format = 'xlsx', ...filters } = params;
    const { data } = await httpClient.get<Blob>('/api/admin/submissions/export', {
      params: { ...cleanFilterParams(filters), format },
      responseType: 'blob',
    });
    return data;
  },

  async getConfig(): Promise<ContestConfigDto> {
    const data = await graphqlRequest<{ contestConfig: ContestConfigDto }>(
      CONTEST_CONFIG_QUERY,
    );
    return data.contestConfig;
  },

  async updateConfig(payload: ContestConfigInput): Promise<ContestConfigDto> {
    const data = await graphqlRequest<{ updateContestConfig: ContestConfigDto }>(
      UPDATE_CONTEST_CONFIG_MUTATION,
      { input: payload },
    );
    return data.updateContestConfig;
  },

  async deleteSubmissions(ids: string[]): Promise<DeleteSubmissionsResult> {
    const data = await graphqlRequest<{
      deleteSubmissions: DeleteSubmissionsResult;
    }>(DELETE_SUBMISSIONS_MUTATION, { ids });
    return data.deleteSubmissions;
  },

  async getLiveHoursAnalytics(
    params: AdminLiveHoursFilterParams,
  ): Promise<AdminLiveHoursReportDto> {
    const query: Record<string, string> = {};
    if (params.period) query.period = params.period;
    if (params.date) query.date = params.date;
    if (params.platform && params.platform !== 'ALL') {
      query.platform = params.platform;
    }
    if (params.includePending !== undefined) {
      query.includePending = String(params.includePending);
    }
    if (params.search?.trim()) query.search = params.search.trim();

    const { data } = await httpClient.get<AdminLiveHoursReportDto>(
      '/api/admin/analytics/live-hours',
      { params: query },
    );
    return data;
  },

  async verifySubmissionLink(id: string): Promise<LinkVerificationResultDto> {
    const { data } = await httpClient.get<LinkVerificationResultDto>(
      `/api/admin/submissions/${encodeURIComponent(id)}/verify-link`,
    );
    return data;
  },

  async analyzeSubmissionWithAi(id: string): Promise<SubmissionDto> {
    const { data } = await httpClient.post<SubmissionDto>(
      `/api/admin/submissions/${encodeURIComponent(id)}/analyze-ai`,
      undefined,
      { timeout: 90_000 },
    );
    return data;
  },

  async getUsers(
    search?: string,
    role?: UserRole | 'ALL',
  ): Promise<AdminUserListItemDto[]> {
    const params: Record<string, string> = {};
    if (search?.trim()) params.search = search.trim();
    if (role && role !== 'ALL') params.role = role;
    const { data } = await httpClient.get<AdminUserListItemDto[]>(
      '/api/admin/users',
      {
        params: Object.keys(params).length > 0 ? params : undefined,
      },
    );
    return data;
  },

  async createUser(
    payload: AdminCreateUserInput,
  ): Promise<AdminUserListItemDto> {
    const { data } = await httpClient.post<AdminUserListItemDto>(
      '/api/admin/users',
      payload,
    );
    return data;
  },

  async updateUser(
    userId: string,
    payload: AdminUpdateUserInput,
  ): Promise<AdminUserListItemDto> {
    const { data } = await httpClient.patch<AdminUserListItemDto>(
      `/api/admin/users/${encodeURIComponent(userId)}`,
      payload,
    );
    return data;
  },

  async deleteUser(userId: string): Promise<AdminDeleteUserResultDto> {
    const { data } = await httpClient.delete<AdminDeleteUserResultDto>(
      `/api/admin/users/${encodeURIComponent(userId)}`,
    );
    return data;
  },

  async resetUserPassword(
    userId: string,
    payload: AdminResetPasswordInput,
  ): Promise<AdminResetPasswordResultDto> {
    const { data } = await httpClient.patch<AdminResetPasswordResultDto>(
      `/api/admin/users/${encodeURIComponent(userId)}/reset-password`,
      payload,
    );
    return data;
  },
};
