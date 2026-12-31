import { Global, Module } from '@nestjs/common';
import { CONTEST_CONFIG_REPOSITORY_PORT } from '../../domain/ports/contest-config-repository.port';
import { SUBMISSION_REPOSITORY_PORT } from '../../domain/ports/submission-repository.port';
import { USER_REPOSITORY_PORT } from '../../domain/ports/user-repository.port';
import { PrismaContestConfigRepository } from './prisma-contest-config.repository';
import { PrismaSubmissionRepository } from './prisma-submission.repository';
import { PrismaUserRepository } from './prisma-user.repository';

@Global()
@Module({
  providers: [
    PrismaUserRepository,
    PrismaContestConfigRepository,
    PrismaSubmissionRepository,
    {
      provide: USER_REPOSITORY_PORT,
      useExisting: PrismaUserRepository,
    },
    {
      provide: CONTEST_CONFIG_REPOSITORY_PORT,
      useExisting: PrismaContestConfigRepository,
    },
    {
      provide: SUBMISSION_REPOSITORY_PORT,
      useExisting: PrismaSubmissionRepository,
    },
  ],
  exports: [
    USER_REPOSITORY_PORT,
    CONTEST_CONFIG_REPOSITORY_PORT,
    SUBMISSION_REPOSITORY_PORT,
  ],
})
export class PersistenceModule {}
