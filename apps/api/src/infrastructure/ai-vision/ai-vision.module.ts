import { Module } from '@nestjs/common';
import { AI_VISION_PORT } from '../../domain/ports/ai-vision.port';
import { AiVisionService } from './ai-vision.service';

@Module({
  providers: [
    AiVisionService,
    {
      provide: AI_VISION_PORT,
      useExisting: AiVisionService,
    },
  ],
  exports: [AiVisionService, AI_VISION_PORT],
})
export class AiVisionModule {}
