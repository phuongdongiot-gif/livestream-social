import { Module } from '@nestjs/common';
import { ContestConfigService } from '../../application/config/contest-config.service';
import { SubmissionsService } from '../../application/submissions/submissions.service';
import { AiVisionModule } from '../../infrastructure/ai-vision/ai-vision.module';
import { StorageModule } from '../../infrastructure/storage/storage.module';
import { SubmissionsController } from './submissions.controller';

@Module({
  imports: [StorageModule, AiVisionModule],
  controllers: [SubmissionsController],
  providers: [SubmissionsService, ContestConfigService],
  exports: [SubmissionsService, ContestConfigService],
})
export class SubmissionsModule {}
