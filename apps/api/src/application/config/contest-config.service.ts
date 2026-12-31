import { Inject, Injectable, Optional } from '@nestjs/common';
import { PublicContestConfigDto } from 'shared';
import {
  ContestConfigUpdatedEvent,
  DOMAIN_EVENTS,
} from '../../domain/events/domain-events';
import {
  CONTEST_CONFIG_REPOSITORY_PORT,
  ContestConfigRepositoryPort,
  DomainContestConfig,
} from '../../domain/ports/contest-config-repository.port';
import {
  EVENT_BUS_PORT,
  EventBusPort,
} from '../../domain/ports/event-bus.port';
import { CacheService } from '../../infrastructure/cache/cache.service';

type CachedContestConfig = Omit<
  DomainContestConfig,
  'updatedAt' | 'contestStartAt' | 'contestEndAt'
> & {
  contestStartAt: string | null;
  contestEndAt: string | null;
  updatedAt: string;
};

@Injectable()
export class ContestConfigService {
  private readonly cacheKey = 'config:default';
  private readonly cacheTtlSeconds = 120;

  constructor(
    @Inject(CONTEST_CONFIG_REPOSITORY_PORT)
    private readonly configRepo: ContestConfigRepositoryPort,
    @Inject(EVENT_BUS_PORT)
    private readonly eventBus: EventBusPort,
    @Optional() private readonly cache?: CacheService,
  ) {}

  async getOrCreateDefault(): Promise<DomainContestConfig> {
    const loadSerialized = async (): Promise<CachedContestConfig> => {
      const fresh = await this.configRepo.getOrCreateDefault();
      return {
        ...fresh,
        contestStartAt: fresh.contestStartAt
          ? fresh.contestStartAt.toISOString()
          : null,
        contestEndAt: fresh.contestEndAt
          ? fresh.contestEndAt.toISOString()
          : null,
        updatedAt: fresh.updatedAt.toISOString(),
      };
    };

    const cached = this.cache
      ? await this.cache.getOrSet<CachedContestConfig>(
          this.cacheKey,
          this.cacheTtlSeconds,
          loadSerialized,
          (c) => typeof c.rewardPerSessionVnd === 'number',
        )
      : await loadSerialized();

    return {
      ...cached,
      contestStartAt: cached.contestStartAt
        ? new Date(cached.contestStartAt)
        : null,
      contestEndAt: cached.contestEndAt ? new Date(cached.contestEndAt) : null,
      updatedAt: new Date(cached.updatedAt),
    };
  }

  async getPublicConfig(): Promise<PublicContestConfigDto> {
    const cfg = await this.getOrCreateDefault();
    return {
      contestName: cfg.contestName,
      projectName: cfg.projectName,
      maxSessionsPerDay: cfg.maxSessionsPerDay,
      minDurationMinutes: cfg.minDurationMinutes,
      submitWindowHours: cfg.submitWindowHours,
      projectKeywords: cfg.projectKeywords,
      manualReviewAll: cfg.manualReviewAll,
      rewardPerSessionVnd: cfg.rewardPerSessionVnd,
      totalPrizePoolVnd: cfg.totalPrizePoolVnd,
      durationAwardVnd: cfg.durationAwardVnd,
      contestStartAt: cfg.contestStartAt
        ? cfg.contestStartAt.toISOString()
        : null,
      contestEndAt: cfg.contestEndAt ? cfg.contestEndAt.toISOString() : null,
      enforceContestWindow: cfg.enforceContestWindow,
    };
  }

  async updateConfig(data: {
    contestName?: string;
    projectName?: string;
    maxSessionsPerDay: number;
    minDurationMinutes: number;
    submitWindowHours: number;
    projectKeywords: string[];
    manualReviewAll?: boolean;
    rewardPerSessionVnd?: number;
    totalPrizePoolVnd?: number;
    durationAwardVnd?: number;
    contestStartAt?: Date | null;
    contestEndAt?: Date | null;
    enforceContestWindow?: boolean;
    aiPaused?: boolean;
    aiDailyCallLimit?: number;
    aiDailyTokenLimit?: number;
    aiMonthlyCostLimitUsd?: number;
  }): Promise<DomainContestConfig> {
    const current = await this.getOrCreateDefault();
    const updated = await this.configRepo.update({
      contestName: data.contestName?.trim() || current.contestName,
      projectName: data.projectName?.trim() || current.projectName,
      maxSessionsPerDay: data.maxSessionsPerDay,
      minDurationMinutes: data.minDurationMinutes,
      submitWindowHours: data.submitWindowHours,
      projectKeywords: data.projectKeywords,
      manualReviewAll: data.manualReviewAll ?? current.manualReviewAll,
      rewardPerSessionVnd:
        data.rewardPerSessionVnd ?? current.rewardPerSessionVnd,
      totalPrizePoolVnd: data.totalPrizePoolVnd ?? current.totalPrizePoolVnd,
      durationAwardVnd: data.durationAwardVnd ?? current.durationAwardVnd,
      contestStartAt:
        data.contestStartAt !== undefined
          ? data.contestStartAt
          : current.contestStartAt,
      contestEndAt:
        data.contestEndAt !== undefined
          ? data.contestEndAt
          : current.contestEndAt,
      enforceContestWindow:
        data.enforceContestWindow ?? current.enforceContestWindow,
      aiPaused: data.aiPaused ?? current.aiPaused,
      aiDailyCallLimit: data.aiDailyCallLimit ?? current.aiDailyCallLimit,
      aiDailyTokenLimit: data.aiDailyTokenLimit ?? current.aiDailyTokenLimit,
      aiMonthlyCostLimitUsd:
        data.aiMonthlyCostLimitUsd ?? current.aiMonthlyCostLimitUsd,
    });

    await this.cache?.invalidateContestConfig();
    await this.cache?.invalidateLeaderboard();
    await this.cache?.invalidateAdminOverview();

    this.eventBus.publish(
      DOMAIN_EVENTS.CONTEST_CONFIG_UPDATED,
      new ContestConfigUpdatedEvent(
        updated.maxSessionsPerDay,
        updated.minDurationMinutes,
        updated.submitWindowHours,
        updated.projectKeywords,
      ),
    );

    return updated;
  }

  async updateAiLimits(data: {
    aiPaused: boolean;
    aiDailyCallLimit: number;
    aiDailyTokenLimit: number;
    aiMonthlyCostLimitUsd: number;
  }): Promise<DomainContestConfig> {
    const current = await this.getOrCreateDefault();
    return this.updateConfig({
      maxSessionsPerDay: current.maxSessionsPerDay,
      minDurationMinutes: current.minDurationMinutes,
      submitWindowHours: current.submitWindowHours,
      projectKeywords: current.projectKeywords,
      manualReviewAll: current.manualReviewAll,
      ...data,
    });
  }
}
