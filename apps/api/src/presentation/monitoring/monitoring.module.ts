import { Global, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { MonitoringService } from '../../application/monitoring/monitoring.service';
import { ApiLoggingInterceptor } from '../../infrastructure/logging/api-logging.interceptor';
import { StorageModule } from '../../infrastructure/storage/storage.module';
import { MonitoringController } from './monitoring.controller';

@Global()
@Module({
  imports: [StorageModule],
  controllers: [MonitoringController],
  providers: [
    MonitoringService,
    {
      provide: APP_INTERCEPTOR,
      useClass: ApiLoggingInterceptor,
    },
  ],
  exports: [MonitoringService],
})
export class MonitoringModule {}
