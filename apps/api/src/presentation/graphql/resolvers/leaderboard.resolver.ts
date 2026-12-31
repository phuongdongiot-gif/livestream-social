import { Args, Query, Resolver } from '@nestjs/graphql';
import { LeaderboardSortBy, Platform } from 'shared';
import { ContestConfigService } from '../../../application/config/contest-config.service';
import {
  LeaderboardPeriod,
  LeaderboardService,
} from '../../../application/leaderboard/leaderboard.service';
import {
  LeaderboardEntryModel,
  PublicContestConfigModel,
} from '../graphql.types';

@Resolver()
export class LeaderboardResolver {
  constructor(
    private readonly leaderboardService: LeaderboardService,
    private readonly configService: ContestConfigService,
  ) {}

  @Query(() => PublicContestConfigModel)
  publicContestConfig() {
    return this.configService.getPublicConfig();
  }

  @Query(() => [LeaderboardEntryModel])
  leaderboard(
    @Args('period', { type: () => String, nullable: true }) period?: string,
    @Args('search', { type: () => String, nullable: true }) search?: string,
    @Args('platform', { type: () => Platform, nullable: true })
    platform?: Platform,
    @Args('sortBy', { type: () => String, nullable: true }) sortBy?: string,
  ) {
    const normalized: LeaderboardPeriod =
      period === 'day' || period === 'week' || period === 'all' ? period : 'all';
    const normalizedSortBy: LeaderboardSortBy =
      sortBy === 'duration' || sortBy === 'sessions' || sortBy === 'score'
        ? sortBy
        : 'score';
    return this.leaderboardService.getLeaderboard(
      normalized,
      search,
      platform,
      normalizedSortBy,
    );
  }
}
