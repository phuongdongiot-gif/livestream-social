import { Module } from '@nestjs/common';
import { LeaderboardService } from '../../application/leaderboard/leaderboard.service';
import { LeaderboardController } from './leaderboard.controller';

@Module({
  controllers: [LeaderboardController],
  providers: [LeaderboardService],
  exports: [LeaderboardService],
})
export class LeaderboardModule {}
