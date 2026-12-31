import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  DEFAULT_REWARD_PER_SESSION_VND,
  LeaderboardEntryDto,
  LeaderboardPeriod,
  LeaderboardSortBy,
  Platform,
} from 'shared';
import {
  SUBMISSION_REPOSITORY_PORT,
  SubmissionRepositoryPort,
} from '../../domain/ports/submission-repository.port';
import {
  getVietnamDateKey,
  getVietnamDayRange,
  getVietnamWeekStartUtc,
} from '../../domain/timezone.util';
import { ContestConfigService } from '../config/contest-config.service';
import { LeaderboardCacheService } from './leaderboard-cache.service';

export type { LeaderboardPeriod };

@Injectable()
export class LeaderboardService {
  constructor(
    @Inject(SUBMISSION_REPOSITORY_PORT)
    private readonly submissionRepo: SubmissionRepositoryPort,
    private readonly cache: LeaderboardCacheService,
    @Optional() private readonly configService?: ContestConfigService,
  ) {}

  async getLeaderboard(
    period: LeaderboardPeriod = 'all',
    search?: string,
    platform?: Platform,
    sortBy: LeaderboardSortBy = 'score',
  ): Promise<LeaderboardEntryDto[]> {
    const now = new Date();
    const vnDateKey = getVietnamDateKey(now);
    const cacheKey = `lb:${period}:${vnDateKey}:${platform ?? 'ALL'}`;
    let ranked = await this.cache.get(cacheKey);

    if (!ranked) {
      let startUtc: Date | undefined;
      let endUtc: Date | undefined;

      if (period === 'day') {
        const range = getVietnamDayRange(now);
        startUtc = range.startUtc;
        endUtc = range.endUtc;
      } else if (period === 'week') {
        startUtc = getVietnamWeekStartUtc(now);
        endUtc = now;
      }

      const rows = await this.submissionRepo.findApprovedForLeaderboard(
        startUtc,
        endUtc,
        platform,
      );

      const map = new Map<
        string,
        {
          userId: string;
          fullName: string;
          employeeCode: string | null;
          approvedSessions: number;
          totalViews: number;
          totalInteractions: number;
          totalDurationMinutes: number;
        }
      >();

      for (const row of rows) {
        const existing = map.get(row.userId);
        if (existing) {
          existing.approvedSessions += 1;
          existing.totalViews += row.viewsCount;
          existing.totalInteractions += row.interactionsCount;
          existing.totalDurationMinutes += row.durationMinutes;
        } else {
          map.set(row.userId, {
            userId: row.userId,
            fullName: row.fullName,
            employeeCode: row.employeeCode,
            approvedSessions: 1,
            totalViews: row.viewsCount,
            totalInteractions: row.interactionsCount,
            totalDurationMinutes: row.durationMinutes,
          });
        }
      }

      const config = await this.configService?.getOrCreateDefault();
      const rewardPerSessionVnd =
        config?.rewardPerSessionVnd ?? DEFAULT_REWARD_PER_SESSION_VND;

      ranked = Array.from(map.values())
        .map((entry) => ({
          ...entry,
          score:
            entry.totalViews +
            entry.totalInteractions * 5 +
            entry.approvedSessions * 500,
          estimatedRewardVnd: entry.approvedSessions * rewardPerSessionVnd,
          rank: 0,
        }))
        .sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          if (b.totalViews !== a.totalViews) return b.totalViews - a.totalViews;
          return b.approvedSessions - a.approvedSessions;
        })
        .map((entry, idx) => ({
          ...entry,
          rank: idx + 1,
        }));

      await this.cache.set(cacheKey, ranked);
    }

    let result = ranked;
    if (sortBy === 'duration') {
      result = [...ranked]
        .sort((a, b) => {
          if (b.totalDurationMinutes !== a.totalDurationMinutes) {
            return b.totalDurationMinutes - a.totalDurationMinutes;
          }
          if (b.approvedSessions !== a.approvedSessions) {
            return b.approvedSessions - a.approvedSessions;
          }
          return b.score - a.score;
        })
        .map((entry, idx) => ({ ...entry, rank: idx + 1 }));
    } else if (sortBy === 'sessions') {
      result = [...ranked]
        .sort((a, b) => {
          if (b.approvedSessions !== a.approvedSessions) {
            return b.approvedSessions - a.approvedSessions;
          }
          if (b.totalDurationMinutes !== a.totalDurationMinutes) {
            return b.totalDurationMinutes - a.totalDurationMinutes;
          }
          return b.score - a.score;
        })
        .map((entry, idx) => ({ ...entry, rank: idx + 1 }));
    }

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      return result.filter(
        (item) =>
          item.fullName.toLowerCase().includes(q) ||
          (item.employeeCode && item.employeeCode.toLowerCase().includes(q)),
      );
    }

    return result;
  }
}
