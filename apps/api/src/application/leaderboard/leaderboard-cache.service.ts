import { Injectable } from '@nestjs/common';
import { LeaderboardEntryDto } from 'shared';
import { CacheService } from '../../infrastructure/cache/cache.service';

@Injectable()
export class LeaderboardCacheService {
  private readonly ttlSeconds = 45;

  constructor(private readonly cache: CacheService) {}

  get(key: string): Promise<LeaderboardEntryDto[] | null> {
    return this.cache.get<LeaderboardEntryDto[]>(key);
  }

  set(key: string, data: LeaderboardEntryDto[]): Promise<void> {
    return this.cache.set(key, data, this.ttlSeconds);
  }

  getOrSet(
    key: string,
    loader: () => Promise<LeaderboardEntryDto[]>,
  ): Promise<LeaderboardEntryDto[]> {
    return this.cache.getOrSet<LeaderboardEntryDto[]>(
      key,
      this.ttlSeconds,
      loader,
    );
  }

  invalidateAll(): Promise<void> {
    return this.cache.invalidateLeaderboard();
  }
}
