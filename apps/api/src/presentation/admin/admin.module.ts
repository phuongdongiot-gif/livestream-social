import { Module } from '@nestjs/common';
import { AdminService } from '../../application/admin/admin.service';
import { LinkVerifierService } from '../../application/admin/link-verifier.service';
import { LiveHoursAnalyticsService } from '../../application/admin/live-hours-analytics.service';
import { SubmissionsExcelExportService } from '../../application/admin/submissions-excel-export.service';
import { ContestConfigService } from '../../application/config/contest-config.service';
import { AiVisionModule } from '../../infrastructure/ai-vision/ai-vision.module';
import { StorageModule } from '../../infrastructure/storage/storage.module';
import { AdminController } from './admin.controller';

@Module({
  imports: [StorageModule, AiVisionModule],
  controllers: [AdminController],
  providers: [
    AdminService,
    ContestConfigService,
    SubmissionsExcelExportService,
    LiveHoursAnalyticsService,
    LinkVerifierService,
  ],
  exports: [AdminService, ContestConfigService],
})
export class AdminModule {}
