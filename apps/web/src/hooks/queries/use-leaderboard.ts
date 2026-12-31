import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  LeaderboardQueryParams,
  leaderboardService,
} from '@/services/leaderboard.service';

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
