import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsUrl,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Platform, VALIDATION_LIMITS } from 'shared';

export class CreateSubmissionDto {
  @ApiProperty({ enum: Platform, example: Platform.TIKTOK })
  @IsEnum(Platform, {
    message: 'Nền tảng phải là FACEBOOK hoặc TIKTOK',
  })
  platform: Platform;

  @ApiProperty({ example: 'https://www.tiktok.com/@creator/live' })
  @IsUrl(
    { require_protocol: true, protocols: ['http', 'https'] },
    { message: 'Link kênh / phiên LIVE phải là URL http:// hoặc https:// hợp lệ' },
  )
  @MaxLength(VALIDATION_LIMITS.CHANNEL_URL_MAX)
  channelUrl: string;
}

export class RegisterLiveLinkDto extends CreateSubmissionDto {
  @ApiPropertyOptional({
    example: 1,
    description: 'Thứ tự phiên LIVE trong ngày (1..3)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  sessionSlot?: number;
}

export class SubmitProofDto {
  @ApiPropertyOptional({ enum: Platform })
  @IsOptional()
  @IsEnum(Platform, {
    message: 'Nền tảng phải là FACEBOOK hoặc TIKTOK',
  })
  platform?: Platform;

  @ApiPropertyOptional({ example: 'https://www.tiktok.com/@creator/live' })
  @IsOptional()
  @IsUrl(
    { require_protocol: true, protocols: ['http', 'https'] },
    { message: 'Link kênh / phiên LIVE phải là URL http:// hoặc https:// hợp lệ' },
  )
  @MaxLength(VALIDATION_LIMITS.CHANNEL_URL_MAX)
  channelUrl?: string;
}
