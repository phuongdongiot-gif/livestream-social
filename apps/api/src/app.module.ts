import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import { ThrottlerModule } from '@nestjs/throttler';
import * as path from 'path';
import { DomainEventsModule } from './application/events/domain-events.module';
import { AiVisionModule } from './infrastructure/ai-vision/ai-vision.module';
import { CacheModule } from './infrastructure/cache/cache.module';
import { EventsModule } from './infrastructure/events/events.module';
import { PersistenceModule } from './infrastructure/persistence/persistence.module';
import { PrismaModule } from './infrastructure/prisma/prisma.module';
import { StorageModule } from './infrastructure/storage/storage.module';
import { AdminModule } from './presentation/admin/admin.module';
import { AuthModule } from './presentation/auth/auth.module';
import { GraphqlApiModule } from './presentation/graphql/graphql-api.module';
import { HealthModule } from './presentation/health/health.module';
import { LeaderboardModule } from './presentation/leaderboard/leaderboard.module';
import { MonitoringModule } from './presentation/monitoring/monitoring.module';
import { SubmissionsModule } from './presentation/submissions/submissions.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60_000,
        limit: 120,
      },
    ]),
    EventsModule,
    CacheModule,
    PrismaModule,
    MonitoringModule,
    PersistenceModule,
    DomainEventsModule,
    StorageModule,
    AiVisionModule,
    AuthModule,
    SubmissionsModule,
    LeaderboardModule,
    AdminModule,
    HealthModule,
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      path: '/graphql',
      autoSchemaFile:
        process.env.NODE_ENV === 'production'
          ? true
          : path.join(process.cwd(), 'src/schema.gql'),
      sortSchema: true,
      introspection: process.env.NODE_ENV !== 'production',
      context: ({ req, res }: { req: unknown; res: unknown }) => ({ req, res }),
    }),
    GraphqlApiModule,
  ],
})
export class AppModule {}
