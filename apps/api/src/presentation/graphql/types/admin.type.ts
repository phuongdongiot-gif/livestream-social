import { Field, Float, InputType, Int, ObjectType } from '@nestjs/graphql';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { VALIDATION_LIMITS } from 'shared';
import { Platform, SubmissionStatus } from './enums.type';
import { SubmissionModel } from './submission.type';

@ObjectType()
export class DailyStatsPointModel {
  @Field()
  date: string;

  @Field(() => Int)
  total: number;

  @Field(() => Int)
  approved: number;

  @Field(() => Int)
  needsReview: number;

  @Field(() => Int)
  rejected: number;
}

@ObjectType()
export class AdminOverviewModel {
  @Field(() => Int)
  totalSubmissions: number;

  @Field(() => Int)
  totalViews: number;

  @Field(() => Int)
  needsReviewCount: number;

  @Field(() => Float)
  approvalRate: number;

  @Field(() => Int)
  approvedCount: number;

  @Field(() => Int)
  rejectedCount: number;

  @Field(() => Float, { nullable: true })
  rewardPerSessionVnd?: number;

  @Field(() => Float, { nullable: true })
  totalPrizePoolVnd?: number;

  @Field(() => Float, { nullable: true })
  estimatedDisbursedVnd?: number;

  @Field(() => Float, { nullable: true })
  remainingPrizePoolVnd?: number;

  @Field(() => [DailyStatsPointModel])
  dailyChart: DailyStatsPointModel[];
}

@ObjectType()
export class PaginatedSubmissionsModel {
  @Field(() => [SubmissionModel])
  items: SubmissionModel[];

  @Field(() => Int)
  total: number;

  @Field(() => Int)
  page: number;

  @Field(() => Int)
  pageSize: number;

  @Field(() => Int)
  totalPages: number;
}

@ObjectType()
export class ContestConfigModel {
  @Field()
  id: string;

  @Field(() => String, { nullable: true })
  contestName?: string;

  @Field(() => String, { nullable: true })
  projectName?: string;

  @Field(() => Int)
  maxSessionsPerDay: number;

  @Field(() => Int)
  minDurationMinutes: number;

  @Field(() => Int)
  submitWindowHours: number;

  @Field(() => [String])
  projectKeywords: string[];

  @Field()
  manualReviewAll: boolean;

  @Field(() => Float, { nullable: true })
  rewardPerSessionVnd?: number;

  @Field(() => Float, { nullable: true })
  totalPrizePoolVnd?: number;

  @Field(() => Float, { nullable: true })
  durationAwardVnd?: number;

  @Field(() => String, { nullable: true })
  contestStartAt?: string | null;

  @Field(() => String, { nullable: true })
  contestEndAt?: string | null;

  @Field(() => Boolean, { nullable: true })
  enforceContestWindow?: boolean;

  @Field()
  updatedAt: string;
}

@ObjectType()
export class PublicContestConfigModel {
  @Field()
  contestName: string;

  @Field()
  projectName: string;

  @Field(() => Int)
  maxSessionsPerDay: number;

  @Field(() => Int)
  minDurationMinutes: number;

  @Field(() => Int)
  submitWindowHours: number;

  @Field(() => [String])
  projectKeywords: string[];

  @Field()
  manualReviewAll: boolean;

  @Field(() => Float)
  rewardPerSessionVnd: number;

  @Field(() => Float)
  totalPrizePoolVnd: number;

  @Field(() => Float)
  durationAwardVnd: number;

  @Field(() => String, { nullable: true })
  contestStartAt: string | null;

  @Field(() => String, { nullable: true })
  contestEndAt: string | null;

  @Field()
  enforceContestWindow: boolean;
}

@ObjectType()
export class DeleteSubmissionsResultModel {
  @Field(() => Int)
  deletedCount: number;

  @Field(() => [String])
  deletedIds: string[];
}

@InputType()
export class AdminSubmissionsFilterGqlInput {
  @Field(() => SubmissionStatus, { nullable: true })
  @IsOptional()
  @IsEnum(SubmissionStatus)
  status?: SubmissionStatus;

  @Field(() => Platform, { nullable: true })
  @IsOptional()
  @IsEnum(Platform)
  platform?: Platform;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  dateFrom?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  dateTo?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  search?: string;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(VALIDATION_LIMITS.PAGE_SIZE_MIN)
  @Max(VALIDATION_LIMITS.PAGE_SIZE_MAX)
  pageSize?: number;
}

@InputType()
export class AdminReviewGqlInput {
  @Field(() => SubmissionStatus)
  @IsIn([SubmissionStatus.APPROVED, SubmissionStatus.REJECTED], {
    message: 'Trạng thái duyệt phải là APPROVED hoặc REJECTED',
  })
  status: SubmissionStatus.APPROVED | SubmissionStatus.REJECTED;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(VALIDATION_LIMITS.DURATION_MINUTES_MAX)
  durationMinutes?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(VALIDATION_LIMITS.METRIC_COUNT_MAX)
  viewsCount?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(VALIDATION_LIMITS.METRIC_COUNT_MAX)
  interactionsCount?: number;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(VALIDATION_LIMITS.REJECTION_REASON_MAX)
  rejectionReason?: string | null;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(VALIDATION_LIMITS.REVIEW_NOTE_MAX)
  note?: string | null;
}

@InputType()
export class UpdateContestConfigGqlInput {
  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(VALIDATION_LIMITS.CONTEST_NAME_MAX)
  contestName?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(VALIDATION_LIMITS.PROJECT_NAME_MAX)
  projectName?: string;

  @Field(() => Int)
  @IsInt()
  @Min(VALIDATION_LIMITS.MAX_SESSIONS_PER_DAY_MIN)
  @Max(VALIDATION_LIMITS.MAX_SESSIONS_PER_DAY_MAX)
  maxSessionsPerDay: number;

  @Field(() => Int)
  @IsInt()
  @Min(VALIDATION_LIMITS.MIN_DURATION_MINUTES_MIN)
  @Max(VALIDATION_LIMITS.MIN_DURATION_MINUTES_MAX)
  minDurationMinutes: number;

  @Field(() => Int)
  @IsInt()
  @Min(VALIDATION_LIMITS.SUBMIT_WINDOW_HOURS_MIN)
  @Max(VALIDATION_LIMITS.SUBMIT_WINDOW_HOURS_MAX)
  submitWindowHours: number;

  @Field(() => [String])
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  projectKeywords: string[];

  @Field(() => Boolean, { nullable: true })
  @IsOptional()
  @IsBoolean()
  manualReviewAll?: boolean;

  @Field(() => Float, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(VALIDATION_LIMITS.REWARD_VND_MAX)
  rewardPerSessionVnd?: number;

  @Field(() => Float, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(VALIDATION_LIMITS.PRIZE_POOL_VND_MAX)
  totalPrizePoolVnd?: number;

  @Field(() => Float, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(VALIDATION_LIMITS.PRIZE_POOL_VND_MAX)
  durationAwardVnd?: number;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  contestStartAt?: string | null;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  contestEndAt?: string | null;

  @Field(() => Boolean, { nullable: true })
  @IsOptional()
  @IsBoolean()
  enforceContestWindow?: boolean;
}
