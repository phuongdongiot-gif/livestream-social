import { Injectable } from '@nestjs/common';
import {
  DEFAULT_CONTEST_NAME,
  DEFAULT_DURATION_AWARD_VND,
  DEFAULT_ENFORCE_CONTEST_WINDOW,
  DEFAULT_MANUAL_REVIEW_ALL,
  DEFAULT_MAX_SESSIONS_PER_DAY,
  DEFAULT_MIN_DURATION_MINUTES,
  DEFAULT_PROJECT_KEYWORDS,
  DEFAULT_PROJECT_NAME,
  DEFAULT_REWARD_PER_SESSION_VND,
  DEFAULT_SUBMIT_WINDOW_HOURS,
  DEFAULT_TOTAL_PRIZE_POOL_VND,
} from 'shared';
import {
  ContestConfigRepositoryPort,
  DomainContestConfig,
  UpdateContestConfigRepoInput,
} from '../../domain/ports/contest-config-repository.port';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PrismaContestConfigRepository
  implements ContestConfigRepositoryPort
{
  constructor(private readonly prisma: PrismaService) {}

  async getOrCreateDefault(): Promise<DomainContestConfig> {
    return this.prisma.contestConfig.upsert({
      where: { id: 'default' },
      update: {},
      create: {
        id: 'default',
        contestName: DEFAULT_CONTEST_NAME,
        projectName: DEFAULT_PROJECT_NAME,
        maxSessionsPerDay: DEFAULT_MAX_SESSIONS_PER_DAY,
        minDurationMinutes: DEFAULT_MIN_DURATION_MINUTES,
        submitWindowHours: DEFAULT_SUBMIT_WINDOW_HOURS,
        projectKeywords: [...DEFAULT_PROJECT_KEYWORDS],
        manualReviewAll: DEFAULT_MANUAL_REVIEW_ALL,
        rewardPerSessionVnd: DEFAULT_REWARD_PER_SESSION_VND,
        totalPrizePoolVnd: DEFAULT_TOTAL_PRIZE_POOL_VND,
        durationAwardVnd: DEFAULT_DURATION_AWARD_VND,
        contestStartAt: null,
        contestEndAt: null,
        enforceContestWindow: DEFAULT_ENFORCE_CONTEST_WINDOW,
        aiPaused: false,
        aiDailyCallLimit: 200,
        aiDailyTokenLimit: 500_000,
        aiMonthlyCostLimitUsd: 10,
      },
    });
  }

  async update(
    input: UpdateContestConfigRepoInput,
  ): Promise<DomainContestConfig> {
    await this.getOrCreateDefault();
    return this.prisma.contestConfig.update({
      where: { id: 'default' },
      data: {
        contestName: input.contestName,
        projectName: input.projectName,
        maxSessionsPerDay: input.maxSessionsPerDay,
        minDurationMinutes: input.minDurationMinutes,
        submitWindowHours: input.submitWindowHours,
        projectKeywords: input.projectKeywords,
        manualReviewAll: input.manualReviewAll,
        rewardPerSessionVnd: input.rewardPerSessionVnd,
        totalPrizePoolVnd: input.totalPrizePoolVnd,
        durationAwardVnd: input.durationAwardVnd,
        contestStartAt: input.contestStartAt,
        contestEndAt: input.contestEndAt,
        enforceContestWindow: input.enforceContestWindow,
        aiPaused: input.aiPaused,
        aiDailyCallLimit: input.aiDailyCallLimit,
        aiDailyTokenLimit: input.aiDailyTokenLimit,
        aiMonthlyCostLimitUsd: input.aiMonthlyCostLimitUsd,
      },
    });
  }
}
