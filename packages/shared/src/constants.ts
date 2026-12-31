export const CONTEST_TIMEZONE = 'Asia/Ho_Chi_Minh';
export const CONTEST_UTC_OFFSET_MS = 7 * 60 * 60 * 1000;

export const DEFAULT_MAX_SESSIONS_PER_DAY = 3;
export const DEFAULT_MIN_DURATION_MINUTES = 90;
export const DEFAULT_SUBMIT_WINDOW_HOURS = 24;
export const DEFAULT_MANUAL_REVIEW_ALL = true;

export const PHASH_MAX_HAMMING_DISTANCE = 5;
export const AI_MIN_CONFIDENCE_SCORE = 0.8;
export const AI_MAX_TAMPERING_SCORE = 0.6;

export const MAX_UPLOAD_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const DEFAULT_PROJECT_KEYWORDS = [
  'Livestream Contest',
  'Cuộc thi Livestream',
  'Mega Live',
  'Dự án 2026',
];

export const QUICK_REJECTION_REASONS = [
  'Ảnh báo cáo bị mờ, không đọc được số liệu',
  'Không có nội dung / #hashtag dự án trong phiên LIVE',
  'Phát hiện dấu hiệu chỉnh sửa ảnh/số liệu',
  'Thời lượng phiên LIVE chưa đạt tối thiểu 90 phút',
  'Ảnh báo cáo trùng lặp hoặc đã sử dụng trước đó',
  'Quá thời hạn nộp bài 24 giờ sau khi kết thúc LIVE',
] as const;

/**
 * Single source of truth for validation bounds shared across
 * Zod schemas, NestJS REST DTOs, and GraphQL InputTypes (DRY).
 */
export const VALIDATION_LIMITS = {
  FULL_NAME_MIN: 2,
  FULL_NAME_MAX: 100,
  EMPLOYEE_CODE_MAX: 50,
  PASSWORD_MIN: 6,
  PASSWORD_MAX: 100,
  CHANNEL_URL_MAX: 500,
  REJECTION_REASON_MAX: 500,
  REVIEW_NOTE_MAX: 1000,
  DURATION_MINUTES_MAX: 10_000,
  METRIC_COUNT_MAX: 1_000_000_000,
  MAX_SESSIONS_PER_DAY_MIN: 1,
  MAX_SESSIONS_PER_DAY_MAX: 20,
  MIN_DURATION_MINUTES_MIN: 1,
  MIN_DURATION_MINUTES_MAX: 1440,
  SUBMIT_WINDOW_HOURS_MIN: 1,
  SUBMIT_WINDOW_HOURS_MAX: 168,
  PAGE_SIZE_MIN: 1,
  PAGE_SIZE_MAX: 100,
  BULK_DELETE_MAX: 100,
  LOG_PAGE_SIZE_MAX: 50,
  PRUNE_LOGS_DAYS_MAX: 365,
  AI_DAILY_CALL_LIMIT_MAX: 100_000,
  AI_DAILY_TOKEN_LIMIT_MAX: 1_000_000_000,
  AI_MONTHLY_COST_LIMIT_USD_MAX: 100_000,
} as const;
