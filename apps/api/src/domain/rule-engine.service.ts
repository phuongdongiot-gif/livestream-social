import {
  AI_MAX_TAMPERING_SCORE,
  AI_MIN_CONFIDENCE_SCORE,
  AiExtractedData,
  SubmissionStatus,
} from 'shared';

export interface ContestRuleConfig {
  maxSessionsPerDay: number;
  minDurationMinutes: number;
  submitWindowHours: number;
  manualReviewAll?: boolean;
}

export interface RuleEvaluationInput {
  aiData: AiExtractedData;
  isDuplicateImage: boolean;
  validSessionsTodayCount: number;
  submittedAt: Date;
  config: ContestRuleConfig;
}

export type RuleTriggeredCode =
  | 'DUPLICATE_PHASH'
  | 'TAMPERING_SUSPECTED'
  | 'LOW_CONFIDENCE'
  | 'MISSING_BRANDING'
  | 'SHORT_DURATION'
  | 'FUTURE_LIVE_END_TIME'
  | 'EXPIRED_SUBMIT_WINDOW'
  | 'DAILY_LIMIT_EXCEEDED'
  | 'PASSED_ALL_RULES';

export interface RuleEvaluationResult {
  status: SubmissionStatus;
  rejectionReason: string | null;
  advisoryNote: string | null;
  ruleTriggered: RuleTriggeredCode;
  liveEndedAt: Date;
}

/**
 * Pure domain service (zero NestJS / Prisma dependencies).
 * Evaluates a livestream submission strictly following the contest priority rules.
 * When `config.manualReviewAll` is true, submissions remain in NEEDS_REVIEW (with
 * `rejectionReason: null` so contestants stay calm) while preserving AI advisory
 * notes for Admin manual review.
 */
export class RuleEngine {
  evaluate(input: RuleEvaluationInput): RuleEvaluationResult {
    const auto = this.evaluateStrictRules(input);

    if (!input.config.manualReviewAll) {
      return {
        ...auto,
        advisoryNote: auto.rejectionReason,
      };
    }

    // Even in manual-review-all mode, enforce the daily session cap against spam
    if (input.validSessionsTodayCount >= input.config.maxSessionsPerDay) {
      const formattedLimit = String(input.config.maxSessionsPerDay).padStart(
        2,
        '0',
      );
      const limitMsg = `Đã vượt quá giới hạn ${formattedLimit} phiên/ngày`;
      return {
        status: SubmissionStatus.REJECTED,
        rejectionReason: limitMsg,
        advisoryNote: limitMsg,
        ruleTriggered: 'DAILY_LIMIT_EXCEEDED',
        liveEndedAt: auto.liveEndedAt,
      };
    }

    const advisoryNote =
      auto.status === SubmissionStatus.APPROVED
        ? 'AI đánh giá đạt đủ điều kiện — sẵn sàng duyệt hợp lệ'
        : `Gợi ý AI cho Admin: ${auto.rejectionReason ?? 'Cần kiểm tra thủ công'}`;

    return {
      status: SubmissionStatus.NEEDS_REVIEW,
      rejectionReason: null,
      advisoryNote,
      ruleTriggered: auto.ruleTriggered,
      liveEndedAt: auto.liveEndedAt,
    };
  }

  private evaluateStrictRules(
    input: RuleEvaluationInput,
  ): Omit<RuleEvaluationResult, 'advisoryNote'> {
    const {
      aiData,
      isDuplicateImage,
      validSessionsTodayCount,
      submittedAt,
      config,
    } = input;

    const parsedEnd = new Date(aiData.live_ended_at_iso);
    const liveEndedAt = Number.isNaN(parsedEnd.getTime())
      ? new Date(0)
      : parsedEnd;

    // Priority 1: Duplicate summary image (pHash Hamming distance <= 5)
    if (isDuplicateImage) {
      return {
        status: SubmissionStatus.REJECTED,
        rejectionReason: 'Ảnh báo cáo đã được sử dụng trước đó',
        ruleTriggered: 'DUPLICATE_PHASH',
        liveEndedAt,
      };
    }

    // Priority 2: AI tampering suspicion score > 0.6
    if (aiData.tampering_suspicion_score > AI_MAX_TAMPERING_SCORE) {
      return {
        status: SubmissionStatus.NEEDS_REVIEW,
        rejectionReason: 'Phát hiện dấu hiệu chỉnh sửa ảnh',
        ruleTriggered: 'TAMPERING_SUSPECTED',
        liveEndedAt,
      };
    }

    // Priority 3: AI confidence score < 0.8
    if (aiData.confidence_score < AI_MIN_CONFIDENCE_SCORE) {
      return {
        status: SubmissionStatus.NEEDS_REVIEW,
        rejectionReason: 'Ảnh mờ hoặc AI đọc độ tin cậy thấp',
        ruleTriggered: 'LOW_CONFIDENCE',
        liveEndedAt,
      };
    }

    // Priority 4: Missing project content / #hashtag in inLiveImage
    if (!aiData.has_project_branding) {
      return {
        status: SubmissionStatus.NEEDS_REVIEW,
        rejectionReason:
          'Không nhận diện rõ nội dung / #hashtag dự án trong ảnh đang LIVE',
        ruleTriggered: 'MISSING_BRANDING',
        liveEndedAt,
      };
    }

    // Priority 5: Minimum duration check (>= minDurationMinutes, default 90)
    if (aiData.duration_minutes < config.minDurationMinutes) {
      return {
        status: SubmissionStatus.REJECTED,
        rejectionReason: `Thời lượng chưa đạt tối thiểu ${config.minDurationMinutes} phút`,
        ruleTriggered: 'SHORT_DURATION',
        liveEndedAt,
      };
    }

    // Priority 6: liveEndedAt must not be in the future and must be within submitWindowHours (24h)
    const elapsedMs = submittedAt.getTime() - liveEndedAt.getTime();
    if (Number.isNaN(parsedEnd.getTime()) || elapsedMs < 0) {
      return {
        status: SubmissionStatus.REJECTED,
        rejectionReason:
          'Thời điểm kết thúc phiên LIVE không hợp lệ hoặc nằm ở tương lai',
        ruleTriggered: 'FUTURE_LIVE_END_TIME',
        liveEndedAt,
      };
    }

    const maxWindowMs = config.submitWindowHours * 60 * 60 * 1000;
    if (elapsedMs > maxWindowMs) {
      return {
        status: SubmissionStatus.REJECTED,
        rejectionReason: `Quá thời hạn nộp bài ${config.submitWindowHours} giờ sau phiên LIVE`,
        ruleTriggered: 'EXPIRED_SUBMIT_WINDOW',
        liveEndedAt,
      };
    }

    // Priority 7: Daily session limit (APPROVED + NEEDS_REVIEW in same VN day)
    if (validSessionsTodayCount >= config.maxSessionsPerDay) {
      const formattedLimit = String(config.maxSessionsPerDay).padStart(2, '0');
      return {
        status: SubmissionStatus.REJECTED,
        rejectionReason: `Đã vượt quá giới hạn ${formattedLimit} phiên/ngày`,
        ruleTriggered: 'DAILY_LIMIT_EXCEEDED',
        liveEndedAt,
      };
    }

    // Priority 8: Passed all rules
    return {
      status: SubmissionStatus.APPROVED,
      rejectionReason: null,
      ruleTriggered: 'PASSED_ALL_RULES',
      liveEndedAt,
    };
  }
}
