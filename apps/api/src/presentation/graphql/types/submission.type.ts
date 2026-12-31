import { Field, Float, InputType, Int, ObjectType } from '@nestjs/graphql';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsUrl,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { VALIDATION_LIMITS } from 'shared';
import { ReviewerModel, SubmissionUserModel } from './auth.type';
import { Platform, SubmissionStatus } from './enums.type';

@ObjectType()
export class AuditLogModel {
  @Field()
  id: string;

  @Field()
  submissionId: string;

  @Field()
  actorId: string;

  @Field(() => String, { nullable: true })
  actorName?: string | null;

  @Field()
  action: string;

  @Field(() => SubmissionStatus)
  oldStatus: SubmissionStatus;

  @Field(() => SubmissionStatus)
  newStatus: SubmissionStatus;

  @Field(() => String, { nullable: true })
  note: string | null;

  @Field()
  createdAt: string;
}

@ObjectType()
export class AiExtractedDataModel {
  @Field(() => String, { nullable: true })
  platform_detected?: string | null;

  @Field(() => Float, { nullable: true })
  duration_minutes?: number | null;

  @Field(() => Float, { nullable: true })
  views_count?: number | null;

  @Field(() => Float, { nullable: true })
  interactions_count?: number | null;

  @Field(() => String, { nullable: true })
  live_ended_at_iso?: string | null;

  @Field(() => Boolean, { nullable: true })
  has_project_branding?: boolean | null;

  @Field(() => Float, { nullable: true })
  tampering_suspicion_score?: number | null;

  @Field(() => Float, { nullable: true })
  confidence_score?: number | null;

  @Field(() => String, { nullable: true })
  notes?: string | null;
}

@ObjectType()
export class SubmissionModel {
  @Field()
  id: string;

  @Field()
  userId: string;

  @Field(() => SubmissionUserModel, { nullable: true })
  user?: SubmissionUserModel | null;

  @Field(() => Platform)
  platform: Platform;

  @Field()
  channelUrl: string;

  @Field(() => Int, { nullable: true })
  sessionSlot?: number | null;

  @Field(() => String, { nullable: true })
  linkSubmittedAt?: string | null;

  @Field(() => String, { nullable: true })
  proofSubmittedAt?: string | null;

  @Field(() => String, { nullable: true })
  inLiveImageUrl: string | null;

  @Field(() => String, { nullable: true })
  summaryImageUrl: string | null;

  @Field(() => String, { nullable: true })
  summaryImagePhash: string | null;

  @Field(() => AiExtractedDataModel, { nullable: true })
  aiExtractedData?: AiExtractedDataModel | null;

  @Field(() => Float)
  aiConfidence: number;

  @Field(() => Float)
  tamperingScore: number;

  @Field()
  hasProjectBranding: boolean;

  @Field(() => Int)
  durationMinutes: number;

  @Field(() => Int)
  viewsCount: number;

  @Field(() => Int)
  interactionsCount: number;

  @Field(() => String, { nullable: true })
  liveEndedAt: string | null;

  @Field()
  submittedAt: string;

  @Field(() => SubmissionStatus)
  status: SubmissionStatus;

  @Field(() => String, { nullable: true })
  rejectionReason: string | null;

  @Field(() => String, { nullable: true })
  reviewedById: string | null;

  @Field(() => ReviewerModel, { nullable: true })
  reviewedBy?: ReviewerModel | null;

  @Field(() => String, { nullable: true })
  reviewedAt: string | null;

  @Field(() => [AuditLogModel], { nullable: true })
  auditLogs?: AuditLogModel[] | null;
}

@ObjectType()
export class MySubmissionsModel {
  @Field(() => [SubmissionModel])
  items: SubmissionModel[];

  @Field(() => [SubmissionModel])
  todaySessions: SubmissionModel[];

  @Field(() => Int)
  todayCount: number;

  @Field(() => Int)
  maxPerDay: number;

  @Field(() => Int)
  completedStepsToday: number;

  @Field(() => Int)
  totalStepsPerDay: number;

  @Field(() => [String])
  projectKeywords: string[];

  @Field()
  manualReviewAll: boolean;
}

@InputType()
export class RegisterLiveLinkInput {
  @Field(() => Platform)
  @IsEnum(Platform, {
    message: 'Nền tảng phải là FACEBOOK hoặc TIKTOK',
  })
  platform: Platform;

  @Field()
  @IsUrl(
    { require_protocol: true, protocols: ['http', 'https'] },
    { message: 'Link kênh / phiên LIVE phải là URL http:// hoặc https:// hợp lệ' },
  )
  @MaxLength(VALIDATION_LIMITS.CHANNEL_URL_MAX)
  channelUrl: string;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  sessionSlot?: number;
}
