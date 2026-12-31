import { AuditLogDto, SubmissionDto, SubmissionStatus } from 'shared';

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  AUTO_EVALUATED: 'AI chấm tự động',
  ADMIN_APPROVED: 'Admin duyệt hợp lệ',
  ADMIN_REJECTED: 'Admin từ chối',
  SEED_AUTO_APPROVED: 'Khởi tạo dữ liệu',
};

export const SUBMISSION_STATUS_LABELS: Record<string, string> = {
  [SubmissionStatus.PENDING_AI]: 'Chờ AI chấm',
  [SubmissionStatus.APPROVED]: 'Hợp lệ',
  [SubmissionStatus.NEEDS_REVIEW]: 'Chờ duyệt',
  [SubmissionStatus.REJECTED]: 'Từ chối',
};

export function getAuditActionLabel(action: string): string {
  return AUDIT_ACTION_LABELS[action] || action;
}

export function getSubmissionStatusLabel(status: string): string {
  return SUBMISSION_STATUS_LABELS[status] || status;
}

export function getAuditActorDisplay(log: AuditLogDto): string {
  const isAutomated =
    log.action === 'AUTO_EVALUATED' || log.action === 'SEED_AUTO_APPROVED';
  return isAutomated ? 'Hệ thống AI' : log.actorName || 'Quản trị viên';
}

export function extractAiNotes(submission: SubmissionDto | null): string {
  if (!submission) return '';
  return typeof submission.aiExtractedData?.notes === 'string'
    ? submission.aiExtractedData.notes
    : '';
}

export function isHealthyAiSubmission(
  submission: SubmissionDto | null,
): boolean {
  return (
    submission !== null &&
    submission.status === SubmissionStatus.APPROVED &&
    submission.aiConfidence >= 0.8 &&
    submission.tamperingScore <= 0.6 &&
    submission.hasProjectBranding
  );
}

export function calculateSubmissionScore(submission: SubmissionDto): number {
  if (submission.status !== SubmissionStatus.APPROVED) return 0;
  return submission.viewsCount + submission.interactionsCount * 5 + 500;
}

export function computeSubmissionQualityStats(items: SubmissionDto[]): {
  avgConfidence: number;
  brandingRate: number;
} {
  if (items.length === 0) {
    return { avgConfidence: 95, brandingRate: 100 };
  }
  const avgConfidence = Math.round(
    (items.reduce((sum, item) => sum + item.aiConfidence, 0) / items.length) *
      100,
  );
  const brandingRate = Math.round(
    (items.filter((item) => item.hasProjectBranding).length / items.length) *
      100,
  );
  return { avgConfidence, brandingRate };
}

export function filterRecentSessions(
  items: SubmissionDto[],
  search: string,
  limit = 4,
): SubmissionDto[] {
  const q = search.trim().toLowerCase();
  const matched = q
    ? items.filter(
        (item) =>
          (item.user?.fullName || '').toLowerCase().includes(q) ||
          (item.user?.phone || '').toLowerCase().includes(q) ||
          item.platform.toLowerCase().includes(q),
      )
    : items;
  return matched.slice(0, limit);
}
