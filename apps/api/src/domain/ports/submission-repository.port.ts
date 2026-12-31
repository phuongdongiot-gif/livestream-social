import {
  AiExtractedData,
  Platform,
  SubmissionDto,
  SubmissionStatus,
} from 'shared';

export const SUBMISSION_REPOSITORY_PORT = Symbol('SUBMISSION_REPOSITORY_PORT');

export interface CreateSubmissionWithAuditInput {
  userId: string;
  platform: Platform;
  channelUrl: string;
  sessionSlot?: number | null;
  linkSubmittedAt?: Date | null;
  proofSubmittedAt?: Date | null;
  inLiveImageUrl: string;
  summaryImageUrl: string;
  summaryImagePhash: string;
  aiExtractedData: AiExtractedData;
  aiConfidence: number;
  tamperingScore: number;
  hasProjectBranding: boolean;
  durationMinutes: number;
  viewsCount: number;
  interactionsCount: number;
  liveEndedAt: Date;
  submittedAt: Date;
  status: SubmissionStatus;
  rejectionReason: string | null;
  auditAction: string;
  auditChanges: Record<string, unknown>;
  auditNote: string;
}

export interface CreateLiveLinkWithAuditInput {
  userId: string;
  platform: Platform;
  channelUrl: string;
  sessionSlot: number;
  linkSubmittedAt: Date;
  submittedAt: Date;
}

export interface UpdateLiveLinkInput {
  submissionId: string;
  userId: string;
  platform: Platform;
  channelUrl: string;
}

export interface CompleteSubmissionProofWithAuditInput {
  submissionId: string;
  userId: string;
  platform: Platform;
  channelUrl: string;
  inLiveImageUrl: string;
  summaryImageUrl: string;
  summaryImagePhash: string;
  aiExtractedData: AiExtractedData;
  aiConfidence: number;
  tamperingScore: number;
  hasProjectBranding: boolean;
  durationMinutes: number;
  viewsCount: number;
  interactionsCount: number;
  liveEndedAt: Date;
  proofSubmittedAt: Date;
  status: SubmissionStatus;
  rejectionReason: string | null;
  auditAction: string;
  auditChanges: Record<string, unknown>;
  auditNote: string;
}

export interface SubmissionFilterCriteria {
  status?: SubmissionStatus;
  platform?: Platform;
  submittedFromUtc?: Date;
  submittedToUtc?: Date;
  search?: string;
}

export interface ReviewSubmissionWithAuditInput {
  submissionId: string;
  adminId: string;
  oldStatus: SubmissionStatus;
  newStatus: SubmissionStatus.APPROVED | SubmissionStatus.REJECTED;
  durationMinutes: number;
  viewsCount: number;
  interactionsCount: number;
  rejectionReason: string | null;
  changes: Record<string, unknown>;
  note: string;
}

export interface UpdateAiAnalysisWithAuditInput {
  submissionId: string;
  adminId: string;
  currentStatus: SubmissionStatus;
  aiExtractedData: AiExtractedData;
  aiConfidence: number;
  tamperingScore: number;
  hasProjectBranding: boolean;
  durationMinutes: number;
  viewsCount: number;
  interactionsCount: number;
  liveEndedAt: Date;
  note: string;
}

export interface LeaderboardAggregationRow {
  userId: string;
  fullName: string;
  employeeCode: string | null;
  durationMinutes: number;
  viewsCount: number;
  interactionsCount: number;
}

export interface OverviewAggregationData {
  totalSubmissions: number;
  approvedCount: number;
  needsReviewCount: number;
  rejectedCount: number;
  approvedViewsSum: number;
  recentRows: Array<{ submittedAt: Date; status: SubmissionStatus }>;
}

export interface SubmissionRepositoryPort {
  findAllSummaryPhashes(excludeSubmissionId?: string): Promise<string[]>;
  countUserValidSessionsInRange(
    userId: string,
    startUtc: Date,
    endUtc: Date,
  ): Promise<number>;
  countUserTotalProofAttemptsInRange(
    userId: string,
    startUtc: Date,
    endUtc: Date,
  ): Promise<number>;
  findUserActiveSessionsInRange(
    userId: string,
    startUtc: Date,
    endUtc: Date,
  ): Promise<SubmissionDto[]>;
  createLiveLinkWithAudit(
    input: CreateLiveLinkWithAuditInput,
  ): Promise<SubmissionDto>;
  updateLiveLinkWithAudit(input: UpdateLiveLinkInput): Promise<SubmissionDto>;
  completeProofWithAudit(
    input: CompleteSubmissionProofWithAuditInput,
  ): Promise<SubmissionDto>;
  createWithAudit(input: CreateSubmissionWithAuditInput): Promise<SubmissionDto>;
  findByUser(
    userId: string,
    status?: SubmissionStatus,
  ): Promise<SubmissionDto[]>;
  findApprovedForLeaderboard(
    startUtc?: Date,
    endUtc?: Date,
    platform?: Platform,
  ): Promise<LeaderboardAggregationRow[]>;
  getOverviewStats(oldestStartUtc: Date): Promise<OverviewAggregationData>;
  findPaginated(
    filter: SubmissionFilterCriteria,
    page: number,
    pageSize: number,
  ): Promise<{ total: number; items: SubmissionDto[] }>;
  findAllMatching(filter: SubmissionFilterCriteria): Promise<SubmissionDto[]>;
  findByIdWithAudit(id: string): Promise<SubmissionDto | null>;
  reviewWithAudit(input: ReviewSubmissionWithAuditInput): Promise<SubmissionDto>;
  updateAiAnalysisWithAudit(
    input: UpdateAiAnalysisWithAuditInput,
  ): Promise<SubmissionDto>;
  findManyByIds(
    ids: string[],
  ): Promise<
    Array<{
      id: string;
      inLiveImageUrl: string | null;
      summaryImageUrl: string | null;
    }>
  >;
  deleteManyByIds(ids: string[]): Promise<number>;
}
