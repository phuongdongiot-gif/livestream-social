import { z } from 'zod';
import { VALIDATION_LIMITS } from '../constants';
import { Platform, SubmissionStatus } from '../enums';
import { paginationQuerySchema } from './common.schema';
import {
  dateKeySchema,
  nonEmptyIdSchema,
  nonNegativeIntSchema,
} from './primitives.schema';

export const adminReviewSchema = z.object({
  status: z.enum([SubmissionStatus.APPROVED, SubmissionStatus.REJECTED], {
    errorMap: () => ({
      message: 'Trạng thái duyệt phải là APPROVED hoặc REJECTED',
    }),
  }),
  durationMinutes: nonNegativeIntSchema(
    VALIDATION_LIMITS.DURATION_MINUTES_MAX,
  ).optional(),
  viewsCount: nonNegativeIntSchema(
    VALIDATION_LIMITS.METRIC_COUNT_MAX,
  ).optional(),
  interactionsCount: nonNegativeIntSchema(
    VALIDATION_LIMITS.METRIC_COUNT_MAX,
  ).optional(),
  rejectionReason: z
    .string()
    .trim()
    .max(VALIDATION_LIMITS.REJECTION_REASON_MAX)
    .optional()
    .nullable(),
  note: z
    .string()
    .trim()
    .max(VALIDATION_LIMITS.REVIEW_NOTE_MAX)
    .optional()
    .nullable(),
});

export const contestConfigSchema = z.object({
  contestName: z
    .string()
    .trim()
    .min(2, 'Tên cuộc thi tối thiểu 2 ký tự')
    .max(VALIDATION_LIMITS.CONTEST_NAME_MAX)
    .optional(),
  projectName: z
    .string()
    .trim()
    .min(1, 'Tên dự án không được trống')
    .max(VALIDATION_LIMITS.PROJECT_NAME_MAX)
    .optional(),
  maxSessionsPerDay: z.coerce
    .number()
    .int()
    .min(VALIDATION_LIMITS.MAX_SESSIONS_PER_DAY_MIN, 'Tối thiểu 1 phiên/ngày')
    .max(VALIDATION_LIMITS.MAX_SESSIONS_PER_DAY_MAX, 'Tối đa 20 phiên/ngày'),
  minDurationMinutes: z.coerce
    .number()
    .int()
    .min(VALIDATION_LIMITS.MIN_DURATION_MINUTES_MIN, 'Tối thiểu 1 phút')
    .max(VALIDATION_LIMITS.MIN_DURATION_MINUTES_MAX, 'Tối đa 1440 phút'),
  submitWindowHours: z.coerce
    .number()
    .int()
    .min(VALIDATION_LIMITS.SUBMIT_WINDOW_HOURS_MIN, 'Tối thiểu 1 giờ')
    .max(VALIDATION_LIMITS.SUBMIT_WINDOW_HOURS_MAX, 'Tối đa 168 giờ'),
  projectKeywords: z
    .array(z.string().trim().min(1))
    .min(1, 'Cần ít nhất 1 từ khóa / #hashtag dự án'),
  manualReviewAll: z.boolean().optional().default(true),
  rewardPerSessionVnd: z.coerce
    .number()
    .int()
    .min(0, 'Tiền thưởng/phiên phải >= 0')
    .max(VALIDATION_LIMITS.REWARD_VND_MAX)
    .optional(),
  totalPrizePoolVnd: z.coerce
    .number()
    .int()
    .min(0, 'Tổng giải thưởng phải >= 0')
    .max(VALIDATION_LIMITS.PRIZE_POOL_VND_MAX)
    .optional(),
  durationAwardVnd: z.coerce
    .number()
    .int()
    .min(0, 'Giải Thời lượng phải >= 0')
    .max(VALIDATION_LIMITS.PRIZE_POOL_VND_MAX)
    .optional(),
  contestStartAt: z.string().trim().optional().nullable(),
  contestEndAt: z.string().trim().optional().nullable(),
  enforceContestWindow: z.boolean().optional(),
  aiPaused: z.boolean().optional(),
  aiDailyCallLimit: z.coerce.number().int().min(0).max(100000).optional(),
  aiDailyTokenLimit: z.coerce.number().int().min(0).max(1000000000).optional(),
  aiMonthlyCostLimitUsd: z.coerce.number().min(0).max(100000).optional(),
});

export const bulkDeleteSubmissionsSchema = z.object({
  ids: z
    .array(nonEmptyIdSchema)
    .min(1, 'Vui lòng chọn ít nhất 01 bài nộp để xóa')
    .max(
      VALIDATION_LIMITS.BULK_DELETE_MAX,
      `Chỉ được xóa tối đa ${VALIDATION_LIMITS.BULK_DELETE_MAX} bài nộp mỗi lần`,
    ),
});

export const adminSubmissionsFilterSchema = paginationQuerySchema.extend({
  status: z.nativeEnum(SubmissionStatus).optional(),
  platform: z.nativeEnum(Platform).optional(),
  dateFrom: dateKeySchema.optional(),
  dateTo: dateKeySchema.optional(),
  search: z.string().trim().max(200).optional(),
});

export type AdminReviewInput = z.infer<typeof adminReviewSchema>;
export type ContestConfigInput = z.infer<typeof contestConfigSchema>;
export type BulkDeleteSubmissionsInput = z.infer<
  typeof bulkDeleteSubmissionsSchema
>;
export type AdminSubmissionsFilterInput = z.infer<
  typeof adminSubmissionsFilterSchema
>;

export interface DailyStatsPoint {
  date: string;
  total: number;
  approved: number;
  needsReview: number;
  rejected: number;
}

export interface AdminOverviewDto {
  totalSubmissions: number;
  totalViews: number;
  needsReviewCount: number;
  approvalRate: number;
  approvedCount: number;
  rejectedCount: number;
  rewardPerSessionVnd?: number;
  totalPrizePoolVnd?: number;
  estimatedDisbursedVnd?: number;
  remainingPrizePoolVnd?: number;
  dailyChart: DailyStatsPoint[];
}

export interface ContestConfigDto {
  id: string;
  contestName?: string;
  projectName?: string;
  maxSessionsPerDay: number;
  minDurationMinutes: number;
  submitWindowHours: number;
  projectKeywords: string[];
  manualReviewAll: boolean;
  rewardPerSessionVnd?: number;
  totalPrizePoolVnd?: number;
  durationAwardVnd?: number;
  contestStartAt?: string | null;
  contestEndAt?: string | null;
  enforceContestWindow?: boolean;
  aiPaused?: boolean;
  aiDailyCallLimit?: number;
  aiDailyTokenLimit?: number;
  aiMonthlyCostLimitUsd?: number;
  updatedAt: string;
}

export interface PublicContestConfigDto {
  contestName: string;
  projectName: string;
  maxSessionsPerDay: number;
  minDurationMinutes: number;
  submitWindowHours: number;
  projectKeywords: string[];
  manualReviewAll: boolean;
  rewardPerSessionVnd: number;
  totalPrizePoolVnd: number;
  durationAwardVnd: number;
  contestStartAt: string | null;
  contestEndAt: string | null;
  enforceContestWindow: boolean;
}

export type LiveHoursPeriod = 'day' | 'week' | 'all';

export interface HourlyLiveBucketDto {
  hour: number;
  label: string;
  minutes: number;
  hours: number;
  sessions: number;
}

export interface WeekdayLiveBucketDto {
  dayIndex: number;
  label: string;
  dateKey: string | null;
  minutes: number;
  hours: number;
  sessions: number;
}

export interface UserLiveHoursRowDto {
  userId: string;
  fullName: string;
  phone: string;
  employeeCode: string | null;
  sessionsCount: number;
  approvedSessions: number;
  pendingSessions: number;
  totalMinutes: number;
  totalHours: number;
  avgMinutesPerSession: number;
  totalViews: number;
  morningHours: number; // 06:00-12:00
  afternoonHours: number; // 12:00-18:00
  eveningHours: number; // 18:00-24:00
  nightHours: number; // 00:00-06:00
  byWeekdayHours: number[]; // [T2, T3, T4, T5, T6, T7, CN]
  peakHour: number | null;
  peakHourLabel: string;
}

export interface AdminLiveHoursReportDto {
  period: LiveHoursPeriod;
  anchorDate: string;
  rangeLabel: string;
  includePending: boolean;
  summary: {
    totalMinutes: number;
    totalHours: number;
    totalSessions: number;
    activeContestants: number;
    avgHoursPerUser: number;
    peakHour: number | null;
    peakHourLabel: string;
    peakWeekdayLabel: string;
  };
  hourlyBreakdown: HourlyLiveBucketDto[];
  weeklyBreakdown: WeekdayLiveBucketDto[];
  users: UserLiveHoursRowDto[];
}

export interface LinkVerificationResultDto {
  url: string;
  detectedPlatform: 'TIKTOK' | 'FACEBOOK' | 'OTHER';
  matchesDeclaredPlatform: boolean;
  channelHandle: string | null;
  isReachable: boolean;
  httpStatus: number | null;
  oembedTitle: string | null;
  oembedAuthorName: string | null;
  oembedThumbnailUrl: string | null;
  note: string;
  checkedAt: string;
}
