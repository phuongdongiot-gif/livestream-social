import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Kiểm tra trạng thái hoạt động của API và Database' })
  async check() {
    await this.prisma.$queryRaw`SELECT 1`;
    return {
      status: 'ok',
      service: 'livestream-contest-api',
      timezone: process.env.TZ || 'Asia/Ho_Chi_Minh',
      mockAi: process.env.MOCK_AI === 'true',
      timestamp: new Date().toISOString(),
    };
  }
}
