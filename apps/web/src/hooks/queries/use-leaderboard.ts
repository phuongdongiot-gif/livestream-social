import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  LeaderboardQueryParams,
  leaderboardService,
} from '@/services/leaderboard.service';

export function usePublicContestConfigQuery() {
  return useQuery({
    queryKey: ['public-contest-config'],
    queryFn: () => leaderboardService.getPublicConfig(),
    staleTime: 120_000,
  });
}

export function useLeaderboardQuery(params: LeaderboardQueryParams = {}) {
  return useQuery({
    queryKey: [
      'leaderboard',
      params.period ?? 'all',
      params.platform ?? 'ALL',
      params.sortBy ?? 'score',
      params.search ?? '',
    ],
    queryFn: () => leaderboardService.getLeaderboard(params),
    placeholderData: keepPreviousData,
  });
}
