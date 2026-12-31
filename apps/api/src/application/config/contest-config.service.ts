import { Inject, Injectable, Optional } from '@nestjs/common';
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

type CachedContestConfig = Omit<DomainContestConfig, 'updatedAt'> & {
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
    const cached = await this.cache?.get<CachedContestConfig>(this.cacheKey);
    if (cached) {
      return {
        ...cached,
        updatedAt: new Date(cached.updatedAt),
      };
    }

    const fresh = await this.configRepo.getOrCreateDefault();
    await this.cache?.set<CachedContestConfig>(
      this.cacheKey,
      {
        ...fresh,
        updatedAt: fresh.updatedAt.toISOString(),
      },
      this.cacheTtlSeconds,
    );
    return fresh;
  }

  async updateConfig(data: {
    maxSessionsPerDay: number;
    minDurationMinutes: number;
    submitWindowHours: number;
    projectKeywords: string[];
    manualReviewAll?: boolean;
    aiPaused?: boolean;
    aiDailyCallLimit?: number;
    aiDailyTokenLimit?: number;
    aiMonthlyCostLimitUsd?: number;
  }): Promise<DomainContestConfig> {
    const current = await this.getOrCreateDefault();
    const updated = await this.configRepo.update({
      ...data,
      manualReviewAll: data.manualReviewAll ?? current.manualReviewAll,
      aiPaused: data.aiPaused ?? current.aiPaused,
      aiDailyCallLimit: data.aiDailyCallLimit ?? current.aiDailyCallLimit,
      aiDailyTokenLimit: data.aiDailyTokenLimit ?? current.aiDailyTokenLimit,
      aiMonthlyCostLimitUsd:
        data.aiMonthlyCostLimitUsd ?? current.aiMonthlyCostLimitUsd,
    });

    await this.cache?.invalidateContestConfig();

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
