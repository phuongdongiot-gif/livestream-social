import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  phoneRegex,
  Platform,
  SubmissionStatus,
  UserRole,
  VALIDATION_LIMITS,
} from 'shared';

export class AdminReviewDto {
  @ApiProperty({ enum: [SubmissionStatus.APPROVED, SubmissionStatus.REJECTED] })
  @IsIn([SubmissionStatus.APPROVED, SubmissionStatus.REJECTED], {
    message: 'Trạng thái duyệt phải là APPROVED hoặc REJECTED',
  })
  status: SubmissionStatus.APPROVED | SubmissionStatus.REJECTED;

  @ApiPropertyOptional({ example: 120 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(VALIDATION_LIMITS.DURATION_MINUTES_MAX)
  durationMinutes?: number;

  @ApiPropertyOptional({ example: 15000 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(VALIDATION_LIMITS.METRIC_COUNT_MAX)
  viewsCount?: number;

  @ApiPropertyOptional({ example: 2200 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(VALIDATION_LIMITS.METRIC_COUNT_MAX)
  interactionsCount?: number;

  @ApiPropertyOptional({ example: 'Ảnh báo cáo mờ' })
  @IsOptional()
  @IsString()
  @MaxLength(VALIDATION_LIMITS.REJECTION_REASON_MAX)
  rejectionReason?: string | null;

  @ApiPropertyOptional({ example: 'Đã kiểm tra thủ công và xác nhận số liệu' })
  @IsOptional()
  @IsString()
  @MaxLength(VALIDATION_LIMITS.REVIEW_NOTE_MAX)
  note?: string | null;
}

export class UpdateContestConfigDto {
  @ApiPropertyOptional({ example: 'Cuộc thi Livestream Fenica' })
  @IsOptional()
  @IsString()
  @MaxLength(VALIDATION_LIMITS.CONTEST_NAME_MAX)
  contestName?: string;

  @ApiPropertyOptional({ example: 'Fenica' })
  @IsOptional()
  @IsString()
  @MaxLength(VALIDATION_LIMITS.PROJECT_NAME_MAX)
  projectName?: string;

  @ApiProperty({ example: 3 })
  @IsInt()
  @Min(VALIDATION_LIMITS.MAX_SESSIONS_PER_DAY_MIN)
  @Max(VALIDATION_LIMITS.MAX_SESSIONS_PER_DAY_MAX)
  maxSessionsPerDay: number;

  @ApiProperty({ example: 90 })
  @IsInt()
  @Min(VALIDATION_LIMITS.MIN_DURATION_MINUTES_MIN)
  @Max(VALIDATION_LIMITS.MIN_DURATION_MINUTES_MAX)
  minDurationMinutes: number;

  @ApiProperty({ example: 24 })
  @IsInt()
  @Min(VALIDATION_LIMITS.SUBMIT_WINDOW_HOURS_MIN)
  @Max(VALIDATION_LIMITS.SUBMIT_WINDOW_HOURS_MAX)
  submitWindowHours: number;

  @ApiProperty({ example: ['#Fenica', '#canhogiare', '#muanhaTPHCM'] })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  projectKeywords: string[];

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  manualReviewAll?: boolean;

  @ApiPropertyOptional({ example: 60000 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(VALIDATION_LIMITS.REWARD_VND_MAX)
  rewardPerSessionVnd?: number;

  @ApiPropertyOptional({ example: 100000000 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(VALIDATION_LIMITS.PRIZE_POOL_VND_MAX)
  totalPrizePoolVnd?: number;

  @ApiPropertyOptional({ example: 5000000 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(VALIDATION_LIMITS.PRIZE_POOL_VND_MAX)
  durationAwardVnd?: number;

  @ApiPropertyOptional({ example: '2026-01-01T00:00:00+07:00', nullable: true })
  @IsOptional()
  @IsString()
  contestStartAt?: string | null;

  @ApiPropertyOptional({ example: '2026-01-07T23:59:59+07:00', nullable: true })
  @IsOptional()
  @IsString()
  contestEndAt?: string | null;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  enforceContestWindow?: boolean;
}

export class AdminSubmissionsQueryDto {
  @ApiPropertyOptional({ enum: SubmissionStatus })
  @IsOptional()
  @IsEnum(SubmissionStatus)
  status?: SubmissionStatus;

  @ApiPropertyOptional({ enum: Platform })
  @IsOptional()
  @IsEnum(Platform)
  platform?: Platform;

  @ApiPropertyOptional({ example: '2026-12-01' })
  @IsOptional()
  @IsString()
  dateFrom?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsString()
  dateTo?: string;

  @ApiPropertyOptional({ example: 'Minh Anh' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ example: 1, default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ example: 20, default: 20 })
  @IsOptional()
  @IsInt()
  @Min(VALIDATION_LIMITS.PAGE_SIZE_MIN)
  @Max(VALIDATION_LIMITS.PAGE_SIZE_MAX)
  pageSize?: number;

  @ApiPropertyOptional({ enum: ['xlsx', 'csv'], default: 'csv' })
  @IsOptional()
  @IsIn(['xlsx', 'csv'])
  format?: 'xlsx' | 'csv';
}

export class BulkDeleteSubmissionsDto {
  @ApiProperty({ example: ['clx123abc', 'clx456def'], type: [String] })
  @IsArray()
  @ArrayMinSize(1, { message: 'Vui lòng chọn ít nhất 01 bài nộp để xóa' })
  @ArrayMaxSize(VALIDATION_LIMITS.BULK_DELETE_MAX, {
    message: `Chỉ được xóa tối đa ${VALIDATION_LIMITS.BULK_DELETE_MAX} bài nộp mỗi lần`,
  })
  @IsString({ each: true })
  ids: string[];
}

export class AdminResetPasswordDto {
  @ApiProperty({ example: 'Sales@2026' })
  @IsString()
  @MinLength(VALIDATION_LIMITS.PASSWORD_MIN, {
    message: `Mật khẩu mới phải có ít nhất ${VALIDATION_LIMITS.PASSWORD_MIN} ký tự`,
  })
  @MaxLength(VALIDATION_LIMITS.PASSWORD_MAX)
  newPassword: string;
}

export class AdminCreateUserDto {
  @ApiProperty({ example: '0912345678' })
  @IsString()
  @Matches(phoneRegex, {
    message: 'Số điện thoại không hợp lệ (9-15 chữ số)',
  })
  phone: string;

  @ApiProperty({ example: 'Nguyễn Minh Anh' })
  @IsString()
  @MinLength(VALIDATION_LIMITS.FULL_NAME_MIN, {
    message: `Họ tên phải từ ${VALIDATION_LIMITS.FULL_NAME_MIN} ký tự`,
  })
  @MaxLength(VALIDATION_LIMITS.FULL_NAME_MAX)
  fullName: string;

  @ApiPropertyOptional({ example: 'NV-101' })
  @IsOptional()
  @IsString()
  @MaxLength(VALIDATION_LIMITS.EMPLOYEE_CODE_MAX)
  employeeCode?: string | null;

  @ApiPropertyOptional({ enum: UserRole, default: UserRole.CONTESTANT })
  @IsOptional()
  @IsEnum(UserRole, { message: 'Vai trò phải là CONTESTANT hoặc ADMIN' })
  role?: UserRole;

  @ApiProperty({ example: 'Live@2026' })
  @IsString()
  @MinLength(VALIDATION_LIMITS.PASSWORD_MIN, {
    message: `Mật khẩu phải có ít nhất ${VALIDATION_LIMITS.PASSWORD_MIN} ký tự`,
  })
  @MaxLength(VALIDATION_LIMITS.PASSWORD_MAX)
  password: string;
}

export class AdminUpdateUserDto {
  @ApiProperty({ example: '0912345678' })
  @IsString()
  @Matches(phoneRegex, {
    message: 'Số điện thoại không hợp lệ (9-15 chữ số)',
  })
  phone: string;

  @ApiProperty({ example: 'Nguyễn Minh Anh' })
  @IsString()
  @MinLength(VALIDATION_LIMITS.FULL_NAME_MIN, {
    message: `Họ tên phải từ ${VALIDATION_LIMITS.FULL_NAME_MIN} ký tự`,
  })
  @MaxLength(VALIDATION_LIMITS.FULL_NAME_MAX)
  fullName: string;

  @ApiPropertyOptional({ example: 'NV-101' })
  @IsOptional()
  @IsString()
  @MaxLength(VALIDATION_LIMITS.EMPLOYEE_CODE_MAX)
  employeeCode?: string | null;

  @ApiProperty({ enum: UserRole })
  @IsEnum(UserRole, { message: 'Vai trò phải là CONTESTANT hoặc ADMIN' })
  role: UserRole;
}
