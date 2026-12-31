import { Injectable } from '@nestjs/common';
import {
  DEFAULT_MANUAL_REVIEW_ALL,
  DEFAULT_MAX_SESSIONS_PER_DAY,
  DEFAULT_MIN_DURATION_MINUTES,
  DEFAULT_PROJECT_KEYWORDS,
  DEFAULT_SUBMIT_WINDOW_HOURS,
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
        maxSessionsPerDay: DEFAULT_MAX_SESSIONS_PER_DAY,
        minDurationMinutes: DEFAULT_MIN_DURATION_MINUTES,
        submitWindowHours: DEFAULT_SUBMIT_WINDOW_HOURS,
        projectKeywords: [...DEFAULT_PROJECT_KEYWORDS],
        manualReviewAll: DEFAULT_MANUAL_REVIEW_ALL,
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
        maxSessionsPerDay: input.maxSessionsPerDay,
        minDurationMinutes: input.minDurationMinutes,
        submitWindowHours: input.submitWindowHours,
        projectKeywords: input.projectKeywords,
        manualReviewAll: input.manualReviewAll,
        aiPaused: input.aiPaused,
        aiDailyCallLimit: input.aiDailyCallLimit,
        aiDailyTokenLimit: input.aiDailyTokenLimit,
        aiMonthlyCostLimitUsd: input.aiMonthlyCostLimitUsd,
      },
    });
  }
}
