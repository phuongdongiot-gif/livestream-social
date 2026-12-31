'use client';

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { UpdateAiLimitsInput } from 'shared';
import {
  AiLogsFilterParams,
  ApiLogsFilterParams,
  monitoringService,
} from '@/services/monitoring.service';

export function useAdminMonitoringOverviewQuery(days = 14) {
  return useQuery({
    queryKey: ['admin-monitoring-overview', days],
    queryFn: () => monitoringService.getOverview(days),
    refetchInterval: 30_000,
  });
}

export function useAdminAiLogsQuery(params: AiLogsFilterParams) {
  return useQuery({
    queryKey: ['admin-ai-logs', params],
    queryFn: () => monitoringService.getAiLogs(params),
    placeholderData: keepPreviousData,
  });
}

export function useAdminApiLogsQuery(params: ApiLogsFilterParams) {
  return useQuery({
    queryKey: ['admin-api-logs', params],
    queryFn: () => monitoringService.getApiLogs(params),
    placeholderData: keepPreviousData,
  });
}

export function usePruneLogsMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (olderThanDays: number) =>
      monitoringService.pruneLogs(olderThanDays),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['admin-monitoring-overview'],
        }),
        queryClient.invalidateQueries({ queryKey: ['admin-ai-logs'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-api-logs'] }),
      ]);
    },
  });
}

export function useUpdateAiLimitsMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateAiLimitsInput) =>
      monitoringService.updateAiLimits(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['admin-monitoring-overview'],
        }),
        queryClient.invalidateQueries({ queryKey: ['admin-config'] }),
      ]);
    },
  });
}

export function useTestConnectionsMutation() {
  return useMutation({
    mutationFn: () => monitoringService.testConnections(),
  });
}
