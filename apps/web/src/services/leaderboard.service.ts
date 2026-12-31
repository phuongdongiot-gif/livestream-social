import type {
  LeaderboardEntryDto,
  LeaderboardPeriod,
  LeaderboardQueryParams,
  LeaderboardSortBy,
} from '@/types';
import { graphqlRequest } from './graphql-client';
import { LEADERBOARD_QUERY } from './graphql/leaderboard.operations';

export type { LeaderboardPeriod, LeaderboardQueryParams, LeaderboardSortBy };

export const leaderboardService = {
  async getLeaderboard(
    params: LeaderboardQueryParams = {},
  ): Promise<LeaderboardEntryDto[]> {
    const data = await graphqlRequest<{ leaderboard: LeaderboardEntryDto[] }>(
      LEADERBOARD_QUERY,
      {
        period: params.period ?? 'all',
        search: params.search?.trim() || undefined,
        platform:
          params.platform && params.platform !== 'ALL'
            ? params.platform
            : undefined,
        sortBy: params.sortBy ?? 'score',
      },
    );
    return data.leaderboard;
  },
};
