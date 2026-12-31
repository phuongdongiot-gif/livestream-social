import { Module } from '@nestjs/common';
import { ContestConfigService } from '../../application/config/contest-config.service';
import { LeaderboardService } from '../../application/leaderboard/leaderboard.service';
import { LeaderboardController } from './leaderboard.controller';

@Module({
  controllers: [LeaderboardController],
  providers: [LeaderboardService, ContestConfigService],
  exports: [LeaderboardService, ContestConfigService],
})
export class LeaderboardModule {}
