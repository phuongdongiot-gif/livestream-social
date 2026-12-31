import { z } from 'zod';
import { Platform, SubmissionStatus } from '../enums';
import { ReviewerSummary, UserSummary } from './auth.schema';
import { httpUrlSchema } from './primitives.schema';

export const createSubmissionSchema = z.object({
  platform: z.nativeEnum(Platform, {
    errorMap: () => ({
      message: 'Vui lòng chọn nền tảng Facebook hoặc TikTok',
    }),
  }),
  channelUrl: httpUrlSchema,
});

export const registerLiveLinkSchema = createSubmissionSchema.extend({
  sessionSlot: z.number().int().min(1).max(10).optional(),
});

export const aiExtractedDataSchema = z.object({
  platform_detected: z.enum(['FACEBOOK', 'TIKTOK', 'UNKNOWN']),
  duration_minutes: z.number().min(0),
  views_count: z.number().min(0),
  interactions_count: z.number().min(0),
  live_ended_at_iso: z.string(),
  has_project_branding: z.boolean(),
  tampering_suspicion_score: z.number().min(0).max(1),
  confidence_score: z.number().min(0).max(1),
  notes: z.string(),
});

export type CreateSubmissionInput = z.infer<typeof createSubmissionSchema>;
export type RegisterLiveLinkInput = z.infer<typeof registerLiveLinkSchema>;
export type AiExtractedData = z.infer<typeof aiExtractedDataSchema>;

export interface AuditLogDto {
  id: string;
  submissionId: string;
  actorId: string;
  actorName?: string;
  action: string;
  oldStatus: SubmissionStatus;
  newStatus: SubmissionStatus;
  changes: Record<string, unknown>;
  note: string | null;
  createdAt: string;
}

export interface SubmissionDto {
  id: string;
  userId: string;
  user?: UserSummary;
  platform: Platform;
  channelUrl: string;
  sessionSlot?: number | null;
  linkSubmittedAt?: string | null;
  proofSubmittedAt?: string | null;
  inLiveImageUrl: string | null;
  summaryImageUrl: string | null;
  summaryImagePhash: string | null;
  aiExtractedData: AiExtractedData | Record<string, unknown> | null;
  aiConfidence: number;
  tamperingScore: number;
  hasProjectBranding: boolean;
  durationMinutes: number;
  viewsCount: number;
  interactionsCount: number;
  liveEndedAt: string | null;
  submittedAt: string;
  status: SubmissionStatus;
  rejectionReason: string | null;
  reviewedById: string | null;
  reviewedBy?: ReviewerSummary | null;
  reviewedAt: string | null;
  auditLogs?: AuditLogDto[];
}

export interface MySubmissionsResponse {
  items: SubmissionDto[];
  todaySessions?: SubmissionDto[];
  todayCount: number;
  maxPerDay: number;
  completedStepsToday?: number;
  totalStepsPerDay?: number;
  projectKeywords?: string[];
  manualReviewAll?: boolean;
}
