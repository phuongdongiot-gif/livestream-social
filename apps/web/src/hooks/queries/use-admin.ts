'use client';

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  AdminCreateUserInput,
  AdminResetPasswordInput,
  AdminReviewInput,
  AdminUpdateUserInput,
  ContestConfigInput,
  SubmissionStatus,
  UserRole,
} from 'shared';
import {
  AdminLiveHoursFilterParams,
  adminService,
  AdminSubmissionsFilterParams,
} from '@/services/admin.service';

export function useAdminOverviewQuery(enabled = true) {
  return useQuery({
    queryKey: ['admin-overview'],
    queryFn: () => adminService.getOverview(),
    enabled,
  });
}

export function useAdminLiveHoursQuery(
  params: AdminLiveHoursFilterParams,
  enabled = true,
) {
  return useQuery({
    queryKey: ['admin-live-hours', params],
    queryFn: () => adminService.getLiveHoursAnalytics(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useAdminSubmissionsQuery(
  params: AdminSubmissionsFilterParams,
  enabled = true,
) {
  return useQuery({
    queryKey: ['admin-submissions', params],
    queryFn: () => adminService.getSubmissions(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useAdminReviewQueueQuery(enabled = true) {
  return useQuery({
    queryKey: ['admin-review-queue'],
    queryFn: () =>
      adminService.getSubmissions({
        status: SubmissionStatus.NEEDS_REVIEW,
        page: 1,
        pageSize: 50,
      }),
    enabled,
  });
}

export function useAdminSubmissionDetailQuery(id: string | null) {
  return useQuery({
    queryKey: ['admin-submission', id],
    queryFn: () => adminService.getSubmissionById(id!),
    enabled: !!id,
  });
}

export function useAdminReviewMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: AdminReviewInput }) =>
      adminService.reviewSubmission(id, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-review-queue'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-overview'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-submissions'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-submission'] }),
        queryClient.invalidateQueries({ queryKey: ['leaderboard'] }),
      ]);
    },
  });
}

export function useContestConfigQuery(enabled = true) {
  return useQuery({
    queryKey: ['admin-config'],
    queryFn: () => adminService.getConfig(),
    enabled,
  });
}

export function useUpdateContestConfigMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: ContestConfigInput) =>
      adminService.updateConfig(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-config'] }),
        queryClient.invalidateQueries({ queryKey: ['public-contest-config'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-overview'] }),
        queryClient.invalidateQueries({ queryKey: ['leaderboard'] }),
        queryClient.invalidateQueries({ queryKey: ['my-submissions'] }),
      ]);
    },
  });
}

export function useExportSubmissionsCsvMutation() {
  return useMutation({
    mutationFn: (
      params: Omit<AdminSubmissionsFilterParams, 'page' | 'pageSize'> & {
        format?: 'xlsx' | 'csv';
      },
    ) => adminService.exportSubmissionsCsv(params),
  });
}

export function useDeleteSubmissionsMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (ids: string[]) => adminService.deleteSubmissions(ids),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-submissions'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-overview'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-review-queue'] }),
        queryClient.invalidateQueries({ queryKey: ['leaderboard'] }),
        queryClient.invalidateQueries({ queryKey: ['my-submissions'] }),
      ]);
    },
  });
}

export function useVerifySubmissionLinkMutation() {
  return useMutation({
    mutationFn: (id: string) => adminService.verifySubmissionLink(id),
  });
}

export function useAnalyzeSubmissionAiMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => adminService.analyzeSubmissionWithAi(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-review-queue'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-submission'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-submissions'] }),
        queryClient.invalidateQueries({
          queryKey: ['admin-monitoring-overview'],
        }),
        queryClient.invalidateQueries({ queryKey: ['admin-ai-logs'] }),
      ]);
    },
  });
}

export function useAdminUsersQuery(
  search?: string,
  enabled = true,
  role?: UserRole | 'ALL',
) {
  return useQuery({
    queryKey: ['admin-users', search ?? '', role ?? 'ALL'],
    queryFn: () => adminService.getUsers(search, role),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useAdminCreateUserMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: AdminCreateUserInput) =>
      adminService.createUser(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
  });
}

export function useAdminUpdateUserMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      userId,
      payload,
    }: {
      userId: string;
      payload: AdminUpdateUserInput;
    }) => adminService.updateUser(userId, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
        queryClient.invalidateQueries({ queryKey: ['leaderboard'] }),
      ]);
    },
  });
}

export function useAdminDeleteUserMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userId: string) => adminService.deleteUser(userId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-overview'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-submissions'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-review-queue'] }),
        queryClient.invalidateQueries({ queryKey: ['leaderboard'] }),
      ]);
    },
  });
}

export function useAdminResetPasswordMutation() {
  return useMutation({
    mutationFn: ({
      userId,
      payload,
    }: {
      userId: string;
      payload: AdminResetPasswordInput;
    }) => adminService.resetUserPassword(userId, payload),
  });
}
