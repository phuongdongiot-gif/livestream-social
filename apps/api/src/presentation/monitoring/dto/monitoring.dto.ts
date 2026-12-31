import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { VALIDATION_LIMITS } from 'shared';

export class AiLogsQueryDto {
  @ApiPropertyOptional({ example: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ example: 15, default: 15 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(VALIDATION_LIMITS.PAGE_SIZE_MIN)
  @Max(VALIDATION_LIMITS.LOG_PAGE_SIZE_MAX)
  pageSize?: number;

  @ApiPropertyOptional({ enum: ['true', 'false'] })
  @IsOptional()
  @IsString()
  @IsIn(['true', 'false', 'ALL'])
  success?: string;
}

export class ApiLogsQueryDto {
  @ApiPropertyOptional({ example: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ example: 20, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(VALIDATION_LIMITS.PAGE_SIZE_MIN)
  @Max(VALIDATION_LIMITS.LOG_PAGE_SIZE_MAX)
  pageSize?: number;

  @ApiPropertyOptional({ example: 'POST' })
  @IsOptional()
  @IsString()
  @MaxLength(16)
  method?: string;

  @ApiPropertyOptional({ enum: ['ALL', '2xx', '4xx', '5xx', 'error'] })
  @IsOptional()
  @IsString()
  @IsIn(['ALL', '2xx', '4xx', '5xx', 'error'])
  statusGroup?: string;

  @ApiPropertyOptional({ example: '/api/submissions' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;
}

export class PruneLogsBodyDto {
  @ApiProperty({ example: 30, description: 'Xóa log cũ hơn X ngày (0 = xóa toàn bộ)' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(VALIDATION_LIMITS.PRUNE_LOGS_DAYS_MAX)
  olderThanDays!: number;
}

export class UpdateAiLimitsBodyDto {
  @ApiProperty({ example: false })
  @IsBoolean()
  aiPaused!: boolean;

  @ApiProperty({ example: 150 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(VALIDATION_LIMITS.AI_DAILY_CALL_LIMIT_MAX)
  aiDailyCallLimit!: number;

  @ApiProperty({ example: 400000 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(VALIDATION_LIMITS.AI_DAILY_TOKEN_LIMIT_MAX)
  aiDailyTokenLimit!: number;

  @ApiProperty({ example: 5 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(VALIDATION_LIMITS.AI_MONTHLY_COST_LIMIT_USD_MAX)
  aiMonthlyCostLimitUsd!: number;
}
