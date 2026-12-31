import { Module } from '@nestjs/common';
import { AdminModule } from '../admin/admin.module';
import { AuthModule } from '../auth/auth.module';
import { LeaderboardModule } from '../leaderboard/leaderboard.module';
import { SubmissionsModule } from '../submissions/submissions.module';
import { AdminResolver } from './resolvers/admin.resolver';
import { AuthResolver } from './resolvers/auth.resolver';
import { LeaderboardResolver } from './resolvers/leaderboard.resolver';
import { SubmissionsResolver } from './resolvers/submissions.resolver';

@Module({
  imports: [AuthModule, SubmissionsModule, LeaderboardModule, AdminModule],
  providers: [
    AuthResolver,
    SubmissionsResolver,
    LeaderboardResolver,
    AdminResolver,
  ],
})
export class GraphqlApiModule {}
