import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { UserRole } from 'shared';
import { MonitoringService } from '../../application/monitoring/monitoring.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';

class AiLogsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize?: number;

  @IsOptional()
  @IsString()
  success?: string;
}

class ApiLogsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize?: number;

  @IsOptional()
  @IsString()
  method?: string;

  @IsOptional()
  @IsString()
  statusGroup?: string;

  @IsOptional()
  @IsString()
  search?: string;
}

class PruneLogsBodyDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(365)
  olderThanDays!: number;
}

class UpdateAiLimitsBodyDto {
  @IsBoolean()
  aiPaused!: boolean;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000)
  aiDailyCallLimit!: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1000000000)
  aiDailyTokenLimit!: number;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100000)
  aiMonthlyCostLimitUsd!: number;
}

@ApiTags('Admin Monitoring & Logs')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('admin/monitoring')
export class MonitoringController {
  constructor(private readonly monitoringService: MonitoringService) {}

  @Get('overview')
  @ApiOperation({
    summary:
      'Thống kê mức sử dụng Gemini AI (lượt gọi, token, chi phí ước tính) và lưu lượng Backend API',
  })
  getOverview(@Query('days') days?: string) {
    const parsedDays = days ? Number.parseInt(days, 10) : 14;
    return this.monitoringService.getUsageOverview(
      Number.isNaN(parsedDays) ? 14 : parsedDays,
    );
  }

  @Get('ai-logs')
  @ApiOperation({ summary: 'Danh sách log các lượt gọi Gemini AI Vision' })
  getAiLogs(@Query() query: AiLogsQueryDto) {
    let successFilter: boolean | undefined;
    if (query.success === 'true') successFilter = true;
    else if (query.success === 'false') successFilter = false;

    return this.monitoringService.getAiLogs({
      page: query.page,
      pageSize: query.pageSize,
      success: successFilter,
    });
  }

  @Get('api-logs')
  @ApiOperation({ summary: 'Danh sách log các request HTTP / GraphQL hệ thống' })
  getApiLogs(@Query() query: ApiLogsQueryDto) {
    return this.monitoringService.getApiLogs({
      page: query.page,
      pageSize: query.pageSize,
      method: query.method,
      statusGroup: query.statusGroup,
      search: query.search,
    });
  }

  @Post('prune')
  @ApiOperation({ summary: 'Dọn dẹp log cũ hơn X ngày (hoặc 0 để xóa sạch)' })
  pruneLogs(@Body() body: PruneLogsBodyDto) {
    return this.monitoringService.pruneLogs(body.olderThanDays);
  }

  @Patch('ai-limits')
  @ApiOperation({
    summary:
      'Cập nhật ngưỡng giới hạn Gemini AI (lượt/ngày, token/ngày, chi phí/tháng) hoặc tạm dừng AI thủ công',
  })
  updateAiLimits(@Body() body: UpdateAiLimitsBodyDto) {
    return this.monitoringService.updateAiLimits({
      aiPaused: body.aiPaused,
      aiDailyCallLimit: body.aiDailyCallLimit,
      aiDailyTokenLimit: body.aiDailyTokenLimit,
      aiMonthlyCostLimitUsd: body.aiMonthlyCostLimitUsd,
    });
  }

  @Post('test-connections')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Kiểm tra kết nối trực tiếp tới PostgreSQL, Redis, Storage và Gemini AI API',
  })
  testConnections() {
    return this.monitoringService.testConnections();
  }
}
