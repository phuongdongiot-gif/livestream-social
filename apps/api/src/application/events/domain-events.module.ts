import { Global, Module } from '@nestjs/common';
import { LeaderboardCacheService } from '../leaderboard/leaderboard-cache.service';
import { DomainEventsListener } from './domain-events.listener';

@Global()
@Module({
  providers: [LeaderboardCacheService, DomainEventsListener],
  exports: [LeaderboardCacheService],
})
export class DomainEventsModule {}
