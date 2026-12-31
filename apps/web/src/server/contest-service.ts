import {
  AdminCreateUserInput,
  AdminDeleteUserResultDto,
  AdminOverviewDto,
  AdminResetPasswordResultDto,
  AdminReviewInput,
  AdminUpdateUserInput,
  AdminUserListItemDto,
  AuthResponse,
  ChangePasswordResultDto,
  ContestConfigDto,
  ContestConfigInput,
  DailyStatsPoint,
  DEFAULT_CONTEST_NAME,
  DEFAULT_DURATION_AWARD_VND,
  DEFAULT_ENFORCE_CONTEST_WINDOW,
  DEFAULT_MANUAL_REVIEW_ALL,
  DEFAULT_MAX_SESSIONS_PER_DAY,
  DEFAULT_MIN_DURATION_MINUTES,
  DEFAULT_PROJECT_KEYWORDS,
  DEFAULT_PROJECT_NAME,
  DEFAULT_REWARD_PER_SESSION_VND,
  DEFAULT_SUBMIT_WINDOW_HOURS,
  DEFAULT_TOTAL_PRIZE_POOL_VND,
  DeleteSubmissionsResult,
  LeaderboardEntryDto,
  LeaderboardPeriod,
  LeaderboardSortBy,
  MySubmissionsResponse,
  PaginatedResponse,
  phoneRegex,
  Platform,
  PublicContestConfigDto,
  SubmissionDto,
  SubmissionStatus,
  UserProfile,
  UserRole,
} from 'shared';
import {
  hashPassword,
  ServerHttpError,
  signAccessToken,
  verifyPassword,
} from './auth';
import { generateId, getDbPool } from './db';
import { deleteImageKitByUrl, uploadImageToImageKit } from './imagekit';
import { invalidateSharedRedisCaches } from './redis';
import {
  getRecentVietnamDateKeys,
  getVietnamDateKey,
  getVietnamDayRange,
  getVietnamWeekStartUtc,
  parseVietnamDateEndUtc,
  parseVietnamDateStartUtc,
} from './timezone';

function toIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Date) return val.toISOString();
  return new Date(String(val)).toISOString();
}

function toIsoOrNull(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  return new Date(String(val)).toISOString();
}

function assertValidHttpUrl(url: string): string {
  const trimmed = url.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new ServerHttpError(
      400,
      'Link phiên LIVE không hợp lệ. Vui lòng dán link đầy đủ bắt đầu bằng https://',
    );
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ServerHttpError(
      400,
      'Link phiên LIVE chỉ chấp nhận đường dẫn http:// hoặc https://',
    );
  }
  return trimmed;
}

interface JoinedSubmissionRow {
  id: string;
  userId: string;
  platform: Platform;
  channelUrl: string;
  sessionSlot: number | null;
  linkSubmittedAt: Date | null;
  proofSubmittedAt: Date | null;
  inLiveImageUrl: string | null;
  summaryImageUrl: string | null;
  summaryImagePhash: string | null;
  aiExtractedData: SubmissionDto['aiExtractedData'];
  aiConfidence: number;
  tamperingScore: number;
  hasProjectBranding: boolean;
  durationMinutes: number;
  viewsCount: number;
  interactionsCount: number;
  liveEndedAt: Date | null;
  submittedAt: Date;
  status: SubmissionStatus;
  rejectionReason: string | null;
  reviewedById: string | null;
  reviewedAt: Date | null;
  u_id?: string | null;
  u_fullName?: string | null;
  u_phone?: string | null;
  u_employeeCode?: string | null;
  r_id?: string | null;
  r_fullName?: string | null;
}

function mapSubmissionRow(
  row: JoinedSubmissionRow,
  auditLogs?: SubmissionDto['auditLogs'],
): SubmissionDto {
  return {
    id: row.id,
    userId: row.userId,
    user: row.u_id
      ? {
          id: row.u_id,
          fullName: row.u_fullName || 'Thí sinh',
          phone: row.u_phone || '',
          employeeCode: row.u_employeeCode ?? null,
        }
      : undefined,
    platform: row.platform,
    channelUrl: row.channelUrl,
    sessionSlot: row.sessionSlot ?? null,
    linkSubmittedAt: toIsoOrNull(row.linkSubmittedAt),
    proofSubmittedAt: toIsoOrNull(row.proofSubmittedAt),
    inLiveImageUrl: row.inLiveImageUrl ?? null,
    summaryImageUrl: row.summaryImageUrl ?? null,
    summaryImagePhash: row.summaryImagePhash ?? null,
    aiExtractedData: row.aiExtractedData ?? null,
    aiConfidence: Number(row.aiConfidence ?? 0),
    tamperingScore: Number(row.tamperingScore ?? 0),
    hasProjectBranding: Boolean(row.hasProjectBranding),
    durationMinutes: Number(row.durationMinutes ?? 0),
    viewsCount: Number(row.viewsCount ?? 0),
    interactionsCount: Number(row.interactionsCount ?? 0),
    liveEndedAt: toIsoOrNull(row.liveEndedAt),
    submittedAt: toIso(row.submittedAt),
    status: row.status,
    rejectionReason: row.rejectionReason ?? null,
    reviewedById: row.reviewedById ?? null,
    reviewedBy: row.r_id
      ? { id: row.r_id, fullName: row.r_fullName || 'Quản trị viên' }
      : null,
    reviewedAt: toIsoOrNull(row.reviewedAt),
    auditLogs,
  };
}

const SUBMISSION_SELECT_SQL = `
  SELECT
    s.*,
    u.id AS u_id,
    u."fullName" AS "u_fullName",
    u.phone AS u_phone,
    u."employeeCode" AS "u_employeeCode",
    r.id AS r_id,
    r."fullName" AS "r_fullName"
  FROM "LiveSubmission" s
  LEFT JOIN "User" u ON u.id = s."userId"
  LEFT JOIN "User" r ON r.id = s."reviewedById"
`;

async function fetchAuditLogsForIds(
  submissionIds: string[],
): Promise<Map<string, NonNullable<SubmissionDto['auditLogs']>>> {
  const map = new Map<string, NonNullable<SubmissionDto['auditLogs']>>();
  if (submissionIds.length === 0) return map;

  const pool = getDbPool();
  const res = await pool.query(
    `
    SELECT a.*, u."fullName" AS "actorName"
    FROM "AuditLog" a
    LEFT JOIN "User" u ON u.id = a."actorId"
    WHERE a."submissionId" = ANY($1::text[])
    ORDER BY a."createdAt" DESC
    `,
    [submissionIds],
  );

  for (const row of res.rows) {
    const list = map.get(row.submissionId) ?? [];
    list.push({
      id: row.id,
      submissionId: row.submissionId,
      actorId: row.actorId,
      actorName: row.actorName ?? undefined,
      action: row.action,
      oldStatus: row.oldStatus,
      newStatus: row.newStatus,
      changes: row.changes ?? {},
      note: row.note ?? null,
      createdAt: toIso(row.createdAt),
    });
    map.set(row.submissionId, list);
  }
  return map;
}

function mapConfigRow(r: Record<string, unknown>): ContestConfigDto {
  return {
    id: String(r.id ?? 'default'),
    contestName: String(r.contestName ?? DEFAULT_CONTEST_NAME),
    projectName: String(r.projectName ?? DEFAULT_PROJECT_NAME),
    maxSessionsPerDay: Number(r.maxSessionsPerDay ?? DEFAULT_MAX_SESSIONS_PER_DAY),
    minDurationMinutes: Number(r.minDurationMinutes ?? DEFAULT_MIN_DURATION_MINUTES),
    submitWindowHours: Number(r.submitWindowHours ?? DEFAULT_SUBMIT_WINDOW_HOURS),
    projectKeywords: Array.isArray(r.projectKeywords) ? (r.projectKeywords as string[]) : [],
    manualReviewAll: Boolean(r.manualReviewAll),
    rewardPerSessionVnd: Number(r.rewardPerSessionVnd ?? DEFAULT_REWARD_PER_SESSION_VND),
    totalPrizePoolVnd: Number(r.totalPrizePoolVnd ?? DEFAULT_TOTAL_PRIZE_POOL_VND),
    durationAwardVnd: Number(r.durationAwardVnd ?? DEFAULT_DURATION_AWARD_VND),
    contestStartAt: toIsoOrNull(r.contestStartAt),
    contestEndAt: toIsoOrNull(r.contestEndAt),
    enforceContestWindow: Boolean(r.enforceContestWindow ?? DEFAULT_ENFORCE_CONTEST_WINDOW),
    aiPaused: Boolean(r.aiPaused),
    aiDailyCallLimit: Number(r.aiDailyCallLimit ?? 200),
    aiDailyTokenLimit: Number(r.aiDailyTokenLimit ?? 500000),
    aiMonthlyCostLimitUsd: Number(r.aiMonthlyCostLimitUsd ?? 10),
    updatedAt: toIso(r.updatedAt),
  };
}

export async function getOrCreateConfig(): Promise<ContestConfigDto> {
  const pool = getDbPool();
  const existing = await pool.query(
    `SELECT * FROM "ContestConfig" WHERE id = 'default' LIMIT 1`,
  );
  if (existing.rows.length > 0) {
    return mapConfigRow(existing.rows[0]);
  }

  const now = new Date();
  const inserted = await pool.query(
    `
    INSERT INTO "ContestConfig" (
      id, "contestName", "projectName", "maxSessionsPerDay", "minDurationMinutes",
      "submitWindowHours", "projectKeywords", "manualReviewAll",
      "rewardPerSessionVnd", "totalPrizePoolVnd", "durationAwardVnd",
      "enforceContestWindow", "updatedAt"
    ) VALUES ('default', $1, $2, $3, $4, $5, $6::text[], $7, $8, $9, $10, $11, $12)
    ON CONFLICT (id) DO UPDATE SET "updatedAt" = EXCLUDED."updatedAt"
    RETURNING *
    `,
    [
      DEFAULT_CONTEST_NAME,
      DEFAULT_PROJECT_NAME,
      DEFAULT_MAX_SESSIONS_PER_DAY,
      DEFAULT_MIN_DURATION_MINUTES,
      DEFAULT_SUBMIT_WINDOW_HOURS,
      [...DEFAULT_PROJECT_KEYWORDS],
      DEFAULT_MANUAL_REVIEW_ALL,
      DEFAULT_REWARD_PER_SESSION_VND,
      DEFAULT_TOTAL_PRIZE_POOL_VND,
      DEFAULT_DURATION_AWARD_VND,
      DEFAULT_ENFORCE_CONTEST_WINDOW,
      now,
    ],
  );
  return mapConfigRow(inserted.rows[0]);
}

export async function getPublicContestConfig(): Promise<PublicContestConfigDto> {
  const cfg = await getOrCreateConfig();
  return {
    contestName: cfg.contestName || DEFAULT_CONTEST_NAME,
    projectName: cfg.projectName || DEFAULT_PROJECT_NAME,
    maxSessionsPerDay: cfg.maxSessionsPerDay,
    minDurationMinutes: cfg.minDurationMinutes,
    submitWindowHours: cfg.submitWindowHours,
    projectKeywords: cfg.projectKeywords,
    manualReviewAll: cfg.manualReviewAll,
    rewardPerSessionVnd: cfg.rewardPerSessionVnd ?? DEFAULT_REWARD_PER_SESSION_VND,
    totalPrizePoolVnd: cfg.totalPrizePoolVnd ?? DEFAULT_TOTAL_PRIZE_POOL_VND,
    durationAwardVnd: cfg.durationAwardVnd ?? DEFAULT_DURATION_AWARD_VND,
    contestStartAt: cfg.contestStartAt ?? null,
    contestEndAt: cfg.contestEndAt ?? null,
    enforceContestWindow: Boolean(cfg.enforceContestWindow),
  };
}

export async function updateConfig(
  input: ContestConfigInput,
): Promise<ContestConfigDto> {
  const pool = getDbPool();
  const current = await getOrCreateConfig();
  const keywords = input.projectKeywords.map((k) => k.trim()).filter(Boolean);
  if (keywords.length === 0) {
    throw new ServerHttpError(400, 'Cần ít nhất 1 từ khóa / #hashtag dự án.');
  }

  const parseDate = (val?: string | null): Date | null => {
    if (val === null || val === '') return null;
    if (val === undefined) return null;
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) {
      throw new ServerHttpError(400, 'Định dạng ngày bắt đầu / kết thúc không hợp lệ.');
    }
    return d;
  };

  const nextStart =
    input.contestStartAt !== undefined
      ? parseDate(input.contestStartAt)
      : current.contestStartAt
        ? new Date(current.contestStartAt)
        : null;
  const nextEnd =
    input.contestEndAt !== undefined
      ? parseDate(input.contestEndAt)
      : current.contestEndAt
        ? new Date(current.contestEndAt)
        : null;

  if (nextStart && nextEnd && nextEnd <= nextStart) {
    throw new ServerHttpError(400, 'Thời gian kết thúc cuộc thi phải sau thời gian bắt đầu.');
  }

  const now = new Date();
  const res = await pool.query(
    `
    INSERT INTO "ContestConfig" (
      id, "contestName", "projectName", "maxSessionsPerDay", "minDurationMinutes",
      "submitWindowHours", "projectKeywords", "manualReviewAll",
      "rewardPerSessionVnd", "totalPrizePoolVnd", "durationAwardVnd",
      "contestStartAt", "contestEndAt", "enforceContestWindow", "updatedAt"
    ) VALUES ('default', $1, $2, $3, $4, $5, $6::text[], $7, $8, $9, $10, $11, $12, $13, $14)
    ON CONFLICT (id) DO UPDATE SET
      "contestName" = EXCLUDED."contestName",
      "projectName" = EXCLUDED."projectName",
      "maxSessionsPerDay" = EXCLUDED."maxSessionsPerDay",
      "minDurationMinutes" = EXCLUDED."minDurationMinutes",
      "submitWindowHours" = EXCLUDED."submitWindowHours",
      "projectKeywords" = EXCLUDED."projectKeywords",
      "manualReviewAll" = COALESCE(EXCLUDED."manualReviewAll", "ContestConfig"."manualReviewAll"),
      "rewardPerSessionVnd" = EXCLUDED."rewardPerSessionVnd",
      "totalPrizePoolVnd" = EXCLUDED."totalPrizePoolVnd",
      "durationAwardVnd" = EXCLUDED."durationAwardVnd",
      "contestStartAt" = EXCLUDED."contestStartAt",
      "contestEndAt" = EXCLUDED."contestEndAt",
      "enforceContestWindow" = EXCLUDED."enforceContestWindow",
      "updatedAt" = EXCLUDED."updatedAt"
    RETURNING *
    `,
    [
      input.contestName?.trim() || current.contestName || DEFAULT_CONTEST_NAME,
      input.projectName?.trim() || current.projectName || DEFAULT_PROJECT_NAME,
      input.maxSessionsPerDay,
      input.minDurationMinutes,
      input.submitWindowHours,
      keywords,
      input.manualReviewAll ?? current.manualReviewAll,
      input.rewardPerSessionVnd ??
        current.rewardPerSessionVnd ??
        DEFAULT_REWARD_PER_SESSION_VND,
      input.totalPrizePoolVnd ??
        current.totalPrizePoolVnd ??
        DEFAULT_TOTAL_PRIZE_POOL_VND,
      input.durationAwardVnd ??
        current.durationAwardVnd ??
        DEFAULT_DURATION_AWARD_VND,
      nextStart,
      nextEnd,
      input.enforceContestWindow ?? current.enforceContestWindow ?? false,
      now,
    ],
  );

  await invalidateSharedRedisCaches({
    contestConfig: true,
    leaderboard: true,
    adminOverview: true,
  });

  return mapConfigRow(res.rows[0]);
}

// ============================
// AUTH OPERATIONS
// ============================

export async function registerUser(input: {
  phone: string;
  fullName: string;
  employeeCode?: string | null;
  password: string;
}): Promise<AuthResponse> {
  const phone = (input.phone || '').trim();
  const fullName = (input.fullName || '').trim();
  const employeeCode = input.employeeCode?.trim() || null;
  const password = input.password || '';

  if (!phoneRegex.test(phone)) {
    throw new ServerHttpError(
      400,
      'Số điện thoại không hợp lệ (bắt đầu bằng 0, 9-11 chữ số)',
    );
  }
  if (fullName.length < 2) {
    throw new ServerHttpError(400, 'Họ tên phải có ít nhất 2 ký tự');
  }
  if (password.length < 6) {
    throw new ServerHttpError(400, 'Mật khẩu phải có ít nhất 6 ký tự');
  }

  const pool = getDbPool();
  const dup = await pool.query(`SELECT id FROM "User" WHERE phone = $1`, [phone]);
  if (dup.rows.length > 0) {
    throw new ServerHttpError(409, 'Số điện thoại này đã được đăng ký');
  }

  const id = generateId();
  const passwordHash = await hashPassword(password);
  const now = new Date();
  const inserted = await pool.query(
    `
    INSERT INTO "User" (id, phone, "fullName", "employeeCode", role, "passwordHash", "tokenVersion", "createdAt", "updatedAt")
    VALUES ($1, $2, $3, $4, 'CONTESTANT', $5, 0, $6, $6)
    RETURNING id, phone, "fullName", "employeeCode", role, "tokenVersion", "createdAt"
    `,
    [id, phone, fullName, employeeCode, passwordHash, now],
  );

  const u = inserted.rows[0];
  const accessToken = signAccessToken({
    sub: u.id,
    phone: u.phone,
    role: u.role as UserRole,
    tv: Number(u.tokenVersion ?? 0),
  });

  return {
    accessToken,
    user: {
      id: u.id,
      phone: u.phone,
      fullName: u.fullName,
      employeeCode: u.employeeCode ?? null,
      role: u.role as UserRole,
      createdAt: toIso(u.createdAt),
    },
  };
}

export async function loginUser(input: {
  phone: string;
  password: string;
}): Promise<AuthResponse> {
  const phone = (input.phone || '').trim();
  const password = input.password || '';
  const pool = getDbPool();

  const res = await pool.query(
    `SELECT id, phone, "fullName", "employeeCode", role, "passwordHash", "tokenVersion", "createdAt" FROM "User" WHERE phone = $1 LIMIT 1`,
    [phone],
  );
  if (res.rows.length === 0) {
    throw new ServerHttpError(401, 'Số điện thoại hoặc mật khẩu không đúng');
  }

  const u = res.rows[0];
  const valid = await verifyPassword(password, u.passwordHash);
  if (!valid) {
    throw new ServerHttpError(401, 'Số điện thoại hoặc mật khẩu không đúng');
  }

  const accessToken = signAccessToken({
    sub: u.id,
    phone: u.phone,
    role: u.role as UserRole,
    tv: Number(u.tokenVersion ?? 0),
  });

  return {
    accessToken,
    user: {
      id: u.id,
      phone: u.phone,
      fullName: u.fullName,
      employeeCode: u.employeeCode ?? null,
      role: u.role as UserRole,
      createdAt: toIso(u.createdAt),
    },
  };
}

export async function getUserProfile(userId: string): Promise<UserProfile> {
  const pool = getDbPool();
  const res = await pool.query(
    `SELECT id, phone, "fullName", "employeeCode", role, "createdAt" FROM "User" WHERE id = $1 LIMIT 1`,
    [userId],
  );
  if (res.rows.length === 0) {
    throw new ServerHttpError(401, 'Không tìm thấy tài khoản');
  }
  const u = res.rows[0];
  return {
    id: u.id,
    phone: u.phone,
    fullName: u.fullName,
    employeeCode: u.employeeCode ?? null,
    role: u.role as UserRole,
    createdAt: toIso(u.createdAt),
  };
}

export async function changeUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<ChangePasswordResultDto> {
  if (!newPassword || newPassword.length < 6) {
    throw new ServerHttpError(400, 'Mật khẩu mới phải có ít nhất 6 ký tự');
  }
  const pool = getDbPool();
  const res = await pool.query(
    `SELECT id, phone, role, "passwordHash" FROM "User" WHERE id = $1 LIMIT 1`,
    [userId],
  );
  if (res.rows.length === 0) {
    throw new ServerHttpError(401, 'Không tìm thấy tài khoản');
  }

  const u = res.rows[0];
  const ok = await verifyPassword(currentPassword, u.passwordHash);
  if (!ok) {
    throw new ServerHttpError(400, 'Mật khẩu hiện tại không chính xác');
  }
  if (newPassword === currentPassword) {
    throw new ServerHttpError(400, 'Mật khẩu mới phải khác mật khẩu hiện tại');
  }

  const nextHash = await hashPassword(newPassword);
  const updated = await pool.query(
    `UPDATE "User" SET "passwordHash" = $1, "tokenVersion" = "tokenVersion" + 1, "updatedAt" = $2 WHERE id = $3 RETURNING "tokenVersion"`,
    [nextHash, new Date(), userId],
  );
  const nextTv = Number(updated.rows[0]?.tokenVersion ?? 1);
  const freshToken = signAccessToken({
    sub: u.id,
    phone: u.phone,
    role: u.role as UserRole,
    tv: nextTv,
  });

  return {
    success: true,
    message:
      'Đổi mật khẩu thành công! Tất cả phiên đăng nhập cũ trên thiết bị khác đã được thu hồi.',
    accessToken: freshToken,
  };
}

// ============================
// SUBMISSIONS (2-STEP 6-PART FLOW + DIRECT IMAGEKIT UPLOAD)
// ============================

export async function getMySubmissions(
  userId: string,
  status?: SubmissionStatus | null,
): Promise<MySubmissionsResponse> {
  const pool = getDbPool();
  const config = await getOrCreateConfig();
  const vnRange = getVietnamDayRange(new Date());

  const params: unknown[] = [userId];
  let whereSql = `WHERE s."userId" = $1`;
  if (status) {
    params.push(status);
    whereSql += ` AND s.status = $2::"SubmissionStatus"`;
  }

  const [itemsRes, todayRes] = await Promise.all([
    pool.query(
      `${SUBMISSION_SELECT_SQL} ${whereSql} ORDER BY s."submittedAt" DESC LIMIT 100`,
      params,
    ),
    pool.query(
      `${SUBMISSION_SELECT_SQL}
       WHERE s."userId" = $1
         AND s."submittedAt" >= $2
         AND s."submittedAt" <= $3
         AND s.status IN ('LINK_SUBMITTED', 'APPROVED', 'NEEDS_REVIEW')
       ORDER BY COALESCE(s."sessionSlot", 99) ASC, s."submittedAt" ASC`,
      [userId, vnRange.startUtc, vnRange.endUtc],
    ),
  ]);

  const items = itemsRes.rows.map((r) => mapSubmissionRow(r));
  const todaySessions = todayRes.rows.map((r) => mapSubmissionRow(r));

  let todayCount = 0;
  let completedStepsToday = 0;
  for (const s of todaySessions) {
    if (s.status === SubmissionStatus.LINK_SUBMITTED) {
      completedStepsToday += 1;
    } else if (
      s.status === SubmissionStatus.APPROVED ||
      s.status === SubmissionStatus.NEEDS_REVIEW
    ) {
      todayCount += 1;
      completedStepsToday += 2;
    }
  }

  return {
    todayCount,
    maxPerDay: config.maxSessionsPerDay,
    completedStepsToday: Math.min(
      config.maxSessionsPerDay * 2,
      completedStepsToday,
    ),
    totalStepsPerDay: config.maxSessionsPerDay * 2,
    todaySessions,
    projectKeywords: config.projectKeywords,
    manualReviewAll: config.manualReviewAll,
    items,
  };
}

function assertServerlessContestWindow(config: ContestConfigDto, now: Date) {
  if (!config.enforceContestWindow) return;
  if (config.contestStartAt && now < new Date(config.contestStartAt)) {
    throw new ServerHttpError(
      400,
      `${config.contestName || 'Cuộc thi'} chưa bắt đầu nhận bài nộp.`,
    );
  }
  if (config.contestEndAt && now > new Date(config.contestEndAt)) {
    throw new ServerHttpError(
      400,
      `${config.contestName || 'Cuộc thi'} đã hết thời gian nhận bài nộp.`,
    );
  }
}

export async function registerLiveLink(
  userId: string,
  input: { platform: Platform; channelUrl: string; sessionSlot?: number | null },
): Promise<SubmissionDto & { todayCount: number; maxPerDay: number }> {
  const platform = input.platform;
  if (platform !== Platform.TIKTOK && platform !== Platform.FACEBOOK) {
    throw new ServerHttpError(400, 'Nền tảng phải là TIKTOK hoặc FACEBOOK.');
  }
  const channelUrl = assertValidHttpUrl(input.channelUrl);

  const pool = getDbPool();
  const config = await getOrCreateConfig();
  const now = new Date();
  assertServerlessContestWindow(config, now);
  const vnRange = getVietnamDayRange(now);

  const todayRes = await pool.query(
    `${SUBMISSION_SELECT_SQL}
     WHERE s."userId" = $1
       AND s."submittedAt" >= $2
       AND s."submittedAt" <= $3
       AND s.status IN ('LINK_SUBMITTED', 'APPROVED', 'NEEDS_REVIEW')
     ORDER BY COALESCE(s."sessionSlot", 99) ASC, s."submittedAt" ASC`,
    [userId, vnRange.startUtc, vnRange.endUtc],
  );

  const activeSessions = todayRes.rows.map((r) => mapSubmissionRow(r));
  const validCompletedCount = activeSessions.filter(
    (s) =>
      s.status === SubmissionStatus.APPROVED ||
      s.status === SubmissionStatus.NEEDS_REVIEW,
  ).length;

  const slotMap = new Map<number, SubmissionDto>();
  activeSessions.forEach((session, idx) => {
    const slot = session.sessionSlot ?? idx + 1;
    if (!slotMap.has(slot)) slotMap.set(slot, session);
  });

  if (input.sessionSlot != null) {
    if (input.sessionSlot < 1 || input.sessionSlot > config.maxSessionsPerDay) {
      throw new ServerHttpError(
        400,
        `Phiên không hợp lệ (chỉ từ Phiên 1 đến Phiên ${config.maxSessionsPerDay}).`,
      );
    }
    const existingSlot = slotMap.get(input.sessionSlot);
    if (existingSlot) {
      if (existingSlot.status === SubmissionStatus.LINK_SUBMITTED) {
        await pool.query(
          `UPDATE "LiveSubmission" SET platform = $1::"Platform", "channelUrl" = $2, "linkSubmittedAt" = $3 WHERE id = $4`,
          [platform, channelUrl, now, existingSlot.id],
        );
        const refreshed = await pool.query(
          `${SUBMISSION_SELECT_SQL} WHERE s.id = $1 LIMIT 1`,
          [existingSlot.id],
        );
        await invalidateSharedRedisCaches({ adminOverview: true });
        return {
          ...mapSubmissionRow(refreshed.rows[0]),
          todayCount: validCompletedCount,
          maxPerDay: config.maxSessionsPerDay,
        };
      }
      throw new ServerHttpError(
        400,
        `Phiên ${input.sessionSlot} hôm nay đã nộp minh chứng rồi. Vui lòng chọn phiên khác.`,
      );
    }
  }

  if (activeSessions.length >= config.maxSessionsPerDay) {
    throw new ServerHttpError(
      400,
      `Bạn đã dùng hết 0${config.maxSessionsPerDay} phiên LIVE trong hôm nay.`,
    );
  }

  let targetSlot = input.sessionSlot ?? undefined;
  if (targetSlot === undefined) {
    for (let i = 1; i <= config.maxSessionsPerDay; i++) {
      if (!slotMap.has(i)) {
        targetSlot = i;
        break;
      }
    }
  }

  const submissionId = generateId();
  const auditId = generateId();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `
      INSERT INTO "LiveSubmission" (
        id, "userId", platform, "channelUrl", "sessionSlot",
        "linkSubmittedAt", "submittedAt", status
      ) VALUES ($1, $2, $3::"Platform", $4, $5, $6, $6, 'LINK_SUBMITTED')
      `,
      [
        submissionId,
        userId,
        platform,
        channelUrl,
        targetSlot ?? activeSessions.length + 1,
        now,
      ],
    );
    await client.query(
      `
      INSERT INTO "AuditLog" (
        id, "submissionId", "actorId", action, "oldStatus", "newStatus", changes, note, "createdAt"
      ) VALUES ($1, $2, $3, 'LINK_REGISTERED', 'LINK_SUBMITTED', 'LINK_SUBMITTED', $4::jsonb, $5, $6)
      `,
      [
        auditId,
        submissionId,
        userId,
        JSON.stringify({ sessionSlot: targetSlot ?? activeSessions.length + 1 }),
        'Thí sinh nộp link LIVE (Bước 1 — Vercel Cloud)',
        now,
      ],
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  await invalidateSharedRedisCaches({ adminOverview: true });
  const created = await pool.query(
    `${SUBMISSION_SELECT_SQL} WHERE s.id = $1 LIMIT 1`,
    [submissionId],
  );

  return {
    ...mapSubmissionRow(created.rows[0]),
    todayCount: validCompletedCount,
    maxPerDay: config.maxSessionsPerDay,
  };
}

export async function submitProofForSession(params: {
  userId: string;
  submissionId: string;
  platform?: Platform;
  channelUrl?: string;
  inLiveBuffer: Buffer;
  summaryBuffer: Buffer;
}): Promise<SubmissionDto & { todayCount: number; maxPerDay: number }> {
  const pool = getDbPool();
  const config = await getOrCreateConfig();
  const now = new Date();
  assertServerlessContestWindow(config, now);
  const vnRange = getVietnamDayRange(now);

  const existingRes = await pool.query(
    `${SUBMISSION_SELECT_SQL} WHERE s.id = $1 LIMIT 1`,
    [params.submissionId],
  );
  if (existingRes.rows.length === 0) {
    throw new ServerHttpError(404, 'Không tìm thấy phiên LIVE đã đăng ký.');
  }
  const existing = existingRes.rows[0] as JoinedSubmissionRow;
  if (existing.userId !== params.userId) {
    throw new ServerHttpError(
      403,
      'Bạn không có quyền nộp minh chứng cho phiên LIVE này.',
    );
  }
  if (existing.status !== SubmissionStatus.LINK_SUBMITTED) {
    throw new ServerHttpError(
      400,
      'Phiên LIVE này đã hoàn tất nộp minh chứng trước đó.',
    );
  }

  // Anti-spam cap per VN day
  const maxDailyAttempts = Math.max(10, config.maxSessionsPerDay * 3);
  const attemptsRes = await pool.query(
    `SELECT COUNT(*)::int AS cnt FROM "LiveSubmission"
     WHERE "userId" = $1 AND "submittedAt" >= $2 AND "submittedAt" <= $3
       AND "summaryImageUrl" IS NOT NULL`,
    [params.userId, vnRange.startUtc, vnRange.endUtc],
  );
  if ((attemptsRes.rows[0]?.cnt ?? 0) >= maxDailyAttempts) {
    throw new ServerHttpError(
      400,
      `Bạn đã đạt giới hạn tối đa ${maxDailyAttempts} lượt gửi minh chứng trong hôm nay.`,
    );
  }

  const nextPlatform = params.platform ?? existing.platform;
  const nextUrl = params.channelUrl
    ? assertValidHttpUrl(params.channelUrl)
    : existing.channelUrl;

  const folder = `submissions/${params.userId}`;
  const [inLiveUploaded, summaryUploaded] = await Promise.all([
    uploadImageToImageKit({ buffer: params.inLiveBuffer, folder }),
    uploadImageToImageKit({ buffer: params.summaryBuffer, folder }),
  ]);

  const aiFallbackJson = {
    platform_detected: nextPlatform,
    duration_minutes: 0,
    views_count: 0,
    interactions_count: 0,
    live_ended_at_iso: now.toISOString(),
    has_project_branding: true,
    tampering_suspicion_score: 0,
    confidence_score: 0,
    notes:
      'Đã lưu 02 ảnh lên ImageKit & DB trực tiếp qua Vercel Cloud — chờ Admin kiểm duyệt hoặc bấm chạy AI đọc số liệu.',
  };

  const auditId = generateId();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `
      UPDATE "LiveSubmission"
      SET
        platform = $1::"Platform",
        "channelUrl" = $2,
        "inLiveImageUrl" = $3,
        "summaryImageUrl" = $4,
        "aiExtractedData" = $5::jsonb,
        "aiConfidence" = 0,
        "tamperingScore" = 0,
        "hasProjectBranding" = true,
        "durationMinutes" = 0,
        "viewsCount" = 0,
        "interactionsCount" = 0,
        "liveEndedAt" = $6,
        "proofSubmittedAt" = $6,
        status = 'NEEDS_REVIEW',
        "rejectionReason" = NULL
      WHERE id = $7
      `,
      [
        nextPlatform,
        nextUrl,
        inLiveUploaded.url,
        summaryUploaded.url,
        JSON.stringify(aiFallbackJson),
        now,
        existing.id,
      ],
    );

    await client.query(
      `
      INSERT INTO "AuditLog" (
        id, "submissionId", "actorId", action, "oldStatus", "newStatus", changes, note, "createdAt"
      ) VALUES ($1, $2, $3, 'AUTO_EVALUATED', 'LINK_SUBMITTED', 'NEEDS_REVIEW', $4::jsonb, $5, $6)
      `,
      [
        auditId,
        existing.id,
        params.userId,
        JSON.stringify({ source: 'vercel-cloud-direct', imagekit: true }),
        'Nộp 02 ảnh minh chứng trực tiếp qua Vercel Cloud → ImageKit + Neon DB (Chờ Admin duyệt)',
        now,
      ],
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  await invalidateSharedRedisCaches({ adminOverview: true });

  const [updatedRes, todayCountRes] = await Promise.all([
    pool.query(`${SUBMISSION_SELECT_SQL} WHERE s.id = $1 LIMIT 1`, [existing.id]),
    pool.query(
      `SELECT COUNT(*)::int AS cnt FROM "LiveSubmission"
       WHERE "userId" = $1 AND "submittedAt" >= $2 AND "submittedAt" <= $3
         AND status IN ('APPROVED', 'NEEDS_REVIEW')`,
      [params.userId, vnRange.startUtc, vnRange.endUtc],
    ),
  ]);

  return {
    ...mapSubmissionRow(updatedRes.rows[0]),
    todayCount: Number(todayCountRes.rows[0]?.cnt ?? 1),
    maxPerDay: config.maxSessionsPerDay,
  };
}

export async function submitOneShotLivestream(params: {
  userId: string;
  platform: Platform;
  channelUrl: string;
  inLiveBuffer: Buffer;
  summaryBuffer: Buffer;
}): Promise<SubmissionDto & { todayCount: number; maxPerDay: number }> {
  const registered = await registerLiveLink(params.userId, {
    platform: params.platform,
    channelUrl: params.channelUrl,
  });

  return submitProofForSession({
    userId: params.userId,
    submissionId: registered.id,
    platform: params.platform,
    channelUrl: params.channelUrl,
    inLiveBuffer: params.inLiveBuffer,
    summaryBuffer: params.summaryBuffer,
  });
}

// ============================
// LEADERBOARD (SCORE + DURATION + SESSIONS)
// ============================

export async function getLeaderboard(params: {
  period?: LeaderboardPeriod;
  search?: string;
  platform?: Platform;
  sortBy?: LeaderboardSortBy;
}): Promise<LeaderboardEntryDto[]> {
  const period = params.period ?? 'all';
  const sortBy = params.sortBy ?? 'score';
  const now = new Date();

  const whereClauses: string[] = [`s.status = 'APPROVED'`];
  const values: unknown[] = [];

  if (period === 'day') {
    const range = getVietnamDayRange(now);
    values.push(range.startUtc, range.endUtc);
    whereClauses.push(
      `s."submittedAt" >= $${values.length - 1} AND s."submittedAt" <= $${values.length}`,
    );
  } else if (period === 'week') {
    const startUtc = getVietnamWeekStartUtc(now);
    values.push(startUtc, now);
    whereClauses.push(
      `s."submittedAt" >= $${values.length - 1} AND s."submittedAt" <= $${values.length}`,
    );
  }

  if (params.platform === Platform.TIKTOK || params.platform === Platform.FACEBOOK) {
    values.push(params.platform);
    whereClauses.push(`s.platform = $${values.length}::"Platform"`);
  }

  const pool = getDbPool();
  const [res, config] = await Promise.all([
    pool.query(
      `
      SELECT
        s."userId",
        u."fullName",
        u."employeeCode",
        COUNT(*)::int AS "approvedSessions",
        COALESCE(SUM(s."viewsCount"), 0)::bigint AS "totalViews",
        COALESCE(SUM(s."interactionsCount"), 0)::bigint AS "totalInteractions",
        COALESCE(SUM(s."durationMinutes"), 0)::bigint AS "totalDurationMinutes"
      FROM "LiveSubmission" s
      INNER JOIN "User" u ON u.id = s."userId"
      WHERE ${whereClauses.join(' AND ')}
      GROUP BY s."userId", u."fullName", u."employeeCode"
      `,
      values,
    ),
    getOrCreateConfig(),
  ]);

  const rewardPerSessionVnd =
    config.rewardPerSessionVnd ?? DEFAULT_REWARD_PER_SESSION_VND;

  let ranked: LeaderboardEntryDto[] = res.rows.map((r) => {
    const approvedSessions = Number(r.approvedSessions);
    const totalViews = Number(r.totalViews);
    const totalInteractions = Number(r.totalInteractions);
    const totalDurationMinutes = Number(r.totalDurationMinutes);
    return {
      rank: 0,
      userId: r.userId,
      fullName: r.fullName,
      employeeCode: r.employeeCode ?? null,
      approvedSessions,
      totalViews,
      totalInteractions,
      totalDurationMinutes,
      score: totalViews + totalInteractions * 5 + approvedSessions * 500,
      estimatedRewardVnd: approvedSessions * rewardPerSessionVnd,
    };
  });

  if (sortBy === 'duration') {
    ranked.sort(
      (a, b) =>
        b.totalDurationMinutes - a.totalDurationMinutes ||
        b.approvedSessions - a.approvedSessions ||
        b.score - a.score,
    );
  } else if (sortBy === 'sessions') {
    ranked.sort(
      (a, b) =>
        b.approvedSessions - a.approvedSessions ||
        b.totalDurationMinutes - a.totalDurationMinutes ||
        b.score - a.score,
    );
  } else {
    ranked.sort(
      (a, b) =>
        b.score - a.score ||
        b.totalViews - a.totalViews ||
        b.approvedSessions - a.approvedSessions,
    );
  }

  ranked = ranked.map((entry, idx) => ({ ...entry, rank: idx + 1 }));

  if (params.search?.trim()) {
    const q = params.search.trim().toLowerCase();
    return ranked.filter(
      (item) =>
        item.fullName.toLowerCase().includes(q) ||
        (item.employeeCode && item.employeeCode.toLowerCase().includes(q)),
    );
  }

  return ranked;
}

// ============================
// ADMIN OPERATIONS ON VERCEL
// ============================

export async function getAdminOverview(): Promise<AdminOverviewDto> {
  const pool = getDbPool();
  const recentDateKeys = getRecentVietnamDateKeys(14);
  const oldestStartUtc = parseVietnamDateStartUtc(recentDateKeys[0]);

  const [aggRes, recentRes, config] = await Promise.all([
    pool.query(`
      SELECT
        COUNT(*)::int AS "totalSubmissions",
        COUNT(*) FILTER (WHERE status = 'APPROVED')::int AS "approvedCount",
        COUNT(*) FILTER (WHERE status = 'NEEDS_REVIEW')::int AS "needsReviewCount",
        COUNT(*) FILTER (WHERE status = 'REJECTED')::int AS "rejectedCount",
        COALESCE(SUM("viewsCount") FILTER (WHERE status = 'APPROVED'), 0)::bigint AS "totalViews"
      FROM "LiveSubmission"
    `),
    pool.query(
      `SELECT "submittedAt", status FROM "LiveSubmission" WHERE "submittedAt" >= $1`,
      [oldestStartUtc],
    ),
    getOrCreateConfig(),
  ]);

  const agg = aggRes.rows[0] ?? {};
  const totalSubmissions = Number(agg.totalSubmissions ?? 0);
  const approvedCount = Number(agg.approvedCount ?? 0);
  const needsReviewCount = Number(agg.needsReviewCount ?? 0);
  const rejectedCount = Number(agg.rejectedCount ?? 0);
  const totalViews = Number(agg.totalViews ?? 0);

  const chartMap = new Map<string, DailyStatsPoint>();
  for (const key of recentDateKeys) {
    chartMap.set(key, {
      date: key,
      total: 0,
      approved: 0,
      needsReview: 0,
      rejected: 0,
    });
  }

  for (const row of recentRes.rows) {
    const key = getVietnamDateKey(new Date(row.submittedAt));
    const bucket = chartMap.get(key);
    if (!bucket) continue;
    bucket.total += 1;
    if (row.status === SubmissionStatus.APPROVED) bucket.approved += 1;
    else if (row.status === SubmissionStatus.NEEDS_REVIEW)
      bucket.needsReview += 1;
    else if (row.status === SubmissionStatus.REJECTED) bucket.rejected += 1;
  }

  const rewardPerSessionVnd =
    config.rewardPerSessionVnd ?? DEFAULT_REWARD_PER_SESSION_VND;
  const totalPrizePoolVnd =
    config.totalPrizePoolVnd ?? DEFAULT_TOTAL_PRIZE_POOL_VND;
  const estimatedDisbursedVnd = approvedCount * rewardPerSessionVnd;
  const remainingPrizePoolVnd = Math.max(
    0,
    totalPrizePoolVnd - estimatedDisbursedVnd,
  );

  return {
    totalSubmissions,
    totalViews,
    needsReviewCount,
    approvalRate:
      totalSubmissions > 0
        ? Math.round((approvedCount / totalSubmissions) * 1000) / 10
        : 0,
    approvedCount,
    rejectedCount,
    rewardPerSessionVnd,
    totalPrizePoolVnd,
    estimatedDisbursedVnd,
    remainingPrizePoolVnd,
    dailyChart: Array.from(chartMap.values()),
  };
}

export async function getAdminSubmissions(filter: {
  status?: SubmissionStatus;
  platform?: Platform;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResponse<SubmissionDto>> {
  const pool = getDbPool();
  const page = Math.max(1, filter.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filter.pageSize ?? 20));

  const where: string[] = [];
  const values: unknown[] = [];

  if (filter.status) {
    values.push(filter.status);
    where.push(`s.status = $${values.length}::"SubmissionStatus"`);
  }
  if (filter.platform) {
    values.push(filter.platform);
    where.push(`s.platform = $${values.length}::"Platform"`);
  }
  if (filter.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(filter.dateFrom)) {
    values.push(parseVietnamDateStartUtc(filter.dateFrom));
    where.push(`s."submittedAt" >= $${values.length}`);
  }
  if (filter.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(filter.dateTo)) {
    values.push(parseVietnamDateEndUtc(filter.dateTo));
    where.push(`s."submittedAt" <= $${values.length}`);
  }
  if (filter.search?.trim()) {
    values.push(`%${filter.search.trim()}%`);
    const p = `$${values.length}`;
    where.push(
      `(u."fullName" ILIKE ${p} OR u.phone ILIKE ${p} OR u."employeeCode" ILIKE ${p} OR s."channelUrl" ILIKE ${p})`,
    );
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const countRes = await pool.query(
    `SELECT COUNT(*)::int AS total FROM "LiveSubmission" s LEFT JOIN "User" u ON u.id = s."userId" ${whereSql}`,
    values,
  );
  const total = Number(countRes.rows[0]?.total ?? 0);

  const listValues = [...values, pageSize, (page - 1) * pageSize];
  const rowsRes = await pool.query(
    `${SUBMISSION_SELECT_SQL} ${whereSql} ORDER BY s."submittedAt" DESC LIMIT $${listValues.length - 1} OFFSET $${listValues.length}`,
    listValues,
  );

  const ids = rowsRes.rows.map((r) => r.id as string);
  const auditMap = await fetchAuditLogsForIds(ids);

  return {
    items: rowsRes.rows.map((r) =>
      mapSubmissionRow(r, auditMap.get(r.id) ?? []),
    ),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getAdminSubmissionById(id: string): Promise<SubmissionDto> {
  const pool = getDbPool();
  const res = await pool.query(
    `${SUBMISSION_SELECT_SQL} WHERE s.id = $1 LIMIT 1`,
    [id],
  );
  if (res.rows.length === 0) {
    throw new ServerHttpError(404, 'Không tìm thấy bài nộp');
  }
  const auditMap = await fetchAuditLogsForIds([id]);
  return mapSubmissionRow(res.rows[0], auditMap.get(id) ?? []);
}

export async function reviewSubmission(
  submissionId: string,
  adminId: string,
  input: AdminReviewInput,
): Promise<SubmissionDto> {
  const existing = await getAdminSubmissionById(submissionId);
  const nextDuration = input.durationMinutes ?? existing.durationMinutes;
  const nextViews = input.viewsCount ?? existing.viewsCount;
  const nextInteractions = input.interactionsCount ?? existing.interactionsCount;
  const nextRejectionReason =
    input.status === SubmissionStatus.APPROVED
      ? null
      : input.rejectionReason?.trim() ||
        existing.rejectionReason ||
        'Bị từ chối bởi Admin';

  const now = new Date();
  const auditId = generateId();
  const pool = getDbPool();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await client.query(
      `
      UPDATE "LiveSubmission"
      SET
        status = $1::"SubmissionStatus",
        "durationMinutes" = $2,
        "viewsCount" = $3,
        "interactionsCount" = $4,
        "rejectionReason" = $5,
        "reviewedById" = $6,
        "reviewedAt" = $7
      WHERE id = $8
      `,
      [
        input.status,
        nextDuration,
        nextViews,
        nextInteractions,
        nextRejectionReason,
        adminId,
        now,
        submissionId,
      ],
    );
    await client.query(
      `
      INSERT INTO "AuditLog" (
        id, "submissionId", "actorId", action, "oldStatus", "newStatus", changes, note, "createdAt"
      ) VALUES ($1, $2, $3, $4, $5::"SubmissionStatus", $6::"SubmissionStatus", $7::jsonb, $8, $9)
      `,
      [
        auditId,
        submissionId,
        adminId,
        input.status === SubmissionStatus.APPROVED
          ? 'ADMIN_APPROVED'
          : 'ADMIN_REJECTED',
        existing.status,
        input.status,
        JSON.stringify({
          durationMinutes: { before: existing.durationMinutes, after: nextDuration },
          viewsCount: { before: existing.viewsCount, after: nextViews },
          interactionsCount: {
            before: existing.interactionsCount,
            after: nextInteractions,
          },
        }),
        input.note?.trim() ||
          (input.status === SubmissionStatus.APPROVED
            ? 'Admin đã duyệt hợp lệ'
            : nextRejectionReason),
        now,
      ],
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  await invalidateSharedRedisCaches({
    leaderboard: true,
    adminOverview: true,
  });

  return getAdminSubmissionById(submissionId);
}

export async function deleteSubmissions(
  ids: string[],
): Promise<DeleteSubmissionsResult> {
  const uniqueIds = Array.from(new Set(ids.map((i) => i.trim()).filter(Boolean)));
  if (uniqueIds.length === 0) {
    throw new ServerHttpError(400, 'Vui lòng chọn ít nhất 01 bài nộp để xóa.');
  }

  const pool = getDbPool();
  const existing = await pool.query(
    `SELECT id, "inLiveImageUrl", "summaryImageUrl" FROM "LiveSubmission" WHERE id = ANY($1::text[])`,
    [uniqueIds],
  );
  if (existing.rows.length === 0) {
    return { deletedCount: 0, deletedIds: [] };
  }

  const deletedIds = existing.rows.map((r) => r.id as string);
  const delRes = await pool.query(
    `DELETE FROM "LiveSubmission" WHERE id = ANY($1::text[])`,
    [deletedIds],
  );

  // Best-effort cleanup of ImageKit files
  const urls: string[] = [];
  for (const r of existing.rows) {
    if (r.inLiveImageUrl) urls.push(r.inLiveImageUrl);
    if (r.summaryImageUrl) urls.push(r.summaryImageUrl);
  }
  await Promise.allSettled(urls.map((u) => deleteImageKitByUrl(u)));
  await invalidateSharedRedisCaches({ leaderboard: true, adminOverview: true });

  return {
    deletedCount: delRes.rowCount ?? deletedIds.length,
    deletedIds,
  };
}

export async function listAdminUsers(
  search?: string,
  role?: UserRole,
): Promise<AdminUserListItemDto[]> {
  const pool = getDbPool();
  const values: unknown[] = [];
  const clauses: string[] = [];

  if (role === UserRole.ADMIN || role === UserRole.CONTESTANT) {
    values.push(role);
    clauses.push(`u.role = $${values.length}::"UserRole"`);
  }
  if (search?.trim()) {
    values.push(`%${search.trim()}%`);
    const idx = values.length;
    clauses.push(
      `(u."fullName" ILIKE $${idx} OR u.phone ILIKE $${idx} OR u."employeeCode" ILIKE $${idx})`,
    );
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';

  const res = await pool.query(
    `
    SELECT
      u.id,
      u.phone,
      u."fullName",
      u."employeeCode",
      u.role,
      u."createdAt",
      COUNT(s.id)::int AS "submissionsCount",
      COUNT(s.id) FILTER (WHERE s.status = 'APPROVED')::int AS "approvedSessionsCount"
    FROM "User" u
    LEFT JOIN "LiveSubmission" s ON s."userId" = u.id
    ${whereSql}
    GROUP BY u.id
    ORDER BY u.role ASC, u."createdAt" DESC
    LIMIT 200
    `,
    values,
  );

  return res.rows.map((u) => ({
    id: u.id,
    phone: u.phone,
    fullName: u.fullName,
    employeeCode: u.employeeCode ?? null,
    role: u.role as UserRole,
    createdAt: toIso(u.createdAt),
    submissionsCount: Number(u.submissionsCount ?? 0),
    approvedSessionsCount: Number(u.approvedSessionsCount ?? 0),
  }));
}

export async function createAdminUser(
  input: AdminCreateUserInput,
): Promise<AdminUserListItemDto> {
  const phone = input.phone.trim();
  const fullName = input.fullName.trim();
  const employeeCode = input.employeeCode?.trim() || null;
  const role = input.role ?? UserRole.CONTESTANT;

  if (!phoneRegex.test(phone)) {
    throw new ServerHttpError(400, 'Số điện thoại không hợp lệ (9-15 chữ số)');
  }
  if (fullName.length < 2) {
    throw new ServerHttpError(400, 'Họ tên phải từ 2 ký tự trở lên');
  }
  if (!input.password || input.password.length < 6) {
    throw new ServerHttpError(400, 'Mật khẩu phải có ít nhất 6 ký tự');
  }

  const pool = getDbPool();
  const existing = await pool.query(
    `SELECT id FROM "User" WHERE phone = $1 LIMIT 1`,
    [phone],
  );
  if (existing.rows.length > 0) {
    throw new ServerHttpError(409, 'Số điện thoại này đã được đăng ký');
  }

  const id = generateId();
  const now = new Date();
  const passwordHash = await hashPassword(input.password);

  await pool.query(
    `
    INSERT INTO "User" (
      id, phone, "fullName", "employeeCode", role, "passwordHash", "createdAt", "updatedAt"
    ) VALUES ($1, $2, $3, $4, $5::"UserRole", $6, $7, $7)
    `,
    [id, phone, fullName, employeeCode, role, passwordHash, now],
  );

  return {
    id,
    phone,
    fullName,
    employeeCode,
    role,
    createdAt: now.toISOString(),
    submissionsCount: 0,
    approvedSessionsCount: 0,
  };
}

export async function updateAdminUser(
  targetUserId: string,
  input: AdminUpdateUserInput,
  adminId: string,
): Promise<AdminUserListItemDto> {
  const phone = input.phone.trim();
  const fullName = input.fullName.trim();
  const employeeCode = input.employeeCode?.trim() || null;
  const role = input.role;

  if (!phoneRegex.test(phone)) {
    throw new ServerHttpError(400, 'Số điện thoại không hợp lệ (9-15 chữ số)');
  }
  if (fullName.length < 2) {
    throw new ServerHttpError(400, 'Họ tên phải từ 2 ký tự trở lên');
  }

  const pool = getDbPool();
  const found = await pool.query(
    `SELECT id, phone, role FROM "User" WHERE id = $1 LIMIT 1`,
    [targetUserId],
  );
  if (found.rows.length === 0) {
    throw new ServerHttpError(404, 'Không tìm thấy tài khoản người dùng');
  }
  const existing = found.rows[0] as { id: string; phone: string; role: UserRole };

  if (phone !== existing.phone) {
    const conflict = await pool.query(
      `SELECT id FROM "User" WHERE phone = $1 AND id <> $2 LIMIT 1`,
      [phone, existing.id],
    );
    if (conflict.rows.length > 0) {
      throw new ServerHttpError(
        409,
        'Số điện thoại này đã được sử dụng bởi tài khoản khác',
      );
    }
  }

  if (
    existing.id === adminId &&
    existing.role === UserRole.ADMIN &&
    role !== UserRole.ADMIN
  ) {
    throw new ServerHttpError(
      400,
      'Bạn không thể tự hạ quyền Quản trị viên của chính mình.',
    );
  }
  if (existing.role === UserRole.ADMIN && role !== UserRole.ADMIN) {
    const countRes = await pool.query(
      `SELECT COUNT(*)::int AS cnt FROM "User" WHERE role = 'ADMIN'`,
    );
    if (Number(countRes.rows[0]?.cnt ?? 0) <= 1) {
      throw new ServerHttpError(
        400,
        'Hệ thống cần ít nhất 01 tài khoản Quản trị viên hoạt động.',
      );
    }
  }

  const revokeSessions = existing.role !== role || existing.phone !== phone;
  await pool.query(
    `
    UPDATE "User"
    SET
      phone = $1,
      "fullName" = $2,
      "employeeCode" = $3,
      role = $4::"UserRole",
      "tokenVersion" = "tokenVersion" + $5,
      "updatedAt" = $6
    WHERE id = $7
    `,
    [phone, fullName, employeeCode, role, revokeSessions ? 1 : 0, new Date(), existing.id],
  );

  await invalidateSharedRedisCaches({ leaderboard: true });

  const list = await listAdminUsers(phone);
  const matched = list.find((u) => u.id === existing.id);
  if (!matched) {
    throw new ServerHttpError(404, 'Không tìm thấy tài khoản sau khi cập nhật');
  }
  return matched;
}

export async function deleteAdminUser(
  targetUserId: string,
  adminId: string,
): Promise<AdminDeleteUserResultDto> {
  if (targetUserId === adminId) {
    throw new ServerHttpError(
      400,
      'Bạn không thể tự xóa tài khoản Quản trị viên đang đăng nhập.',
    );
  }

  const pool = getDbPool();
  const found = await pool.query(
    `SELECT id, phone, "fullName", role FROM "User" WHERE id = $1 LIMIT 1`,
    [targetUserId],
  );
  if (found.rows.length === 0) {
    throw new ServerHttpError(404, 'Không tìm thấy tài khoản người dùng');
  }
  const existing = found.rows[0] as {
    id: string;
    phone: string;
    fullName: string;
    role: UserRole;
  };

  if (existing.role === UserRole.ADMIN) {
    const countRes = await pool.query(
      `SELECT COUNT(*)::int AS cnt FROM "User" WHERE role = 'ADMIN'`,
    );
    if (Number(countRes.rows[0]?.cnt ?? 0) <= 1) {
      throw new ServerHttpError(
        400,
        'Không thể xóa tài khoản Quản trị viên duy nhất còn lại.',
      );
    }
  }

  const subsRes = await pool.query(
    `SELECT "inLiveImageUrl", "summaryImageUrl" FROM "LiveSubmission" WHERE "userId" = $1`,
    [existing.id],
  );

  await pool.query(`DELETE FROM "User" WHERE id = $1`, [existing.id]);

  const urls: string[] = [];
  for (const row of subsRes.rows) {
    if (row.inLiveImageUrl) urls.push(row.inLiveImageUrl);
    if (row.summaryImageUrl) urls.push(row.summaryImageUrl);
  }
  if (urls.length > 0) {
    await Promise.allSettled(urls.map((u) => deleteImageKitByUrl(u)));
  }

  await invalidateSharedRedisCaches({ leaderboard: true, adminOverview: true });

  return {
    success: true,
    userId: existing.id,
    phone: existing.phone,
    fullName: existing.fullName,
    deletedSubmissionsCount: subsRes.rows.length,
    message: `Đã xóa tài khoản ${existing.fullName} (${existing.phone}) cùng ${subsRes.rows.length} bài nộp liên quan.`,
  };
}

export async function resetUserPasswordByAdmin(
  targetUserId: string,
  newPassword: string,
): Promise<AdminResetPasswordResultDto> {
  if (!newPassword || newPassword.length < 6) {
    throw new ServerHttpError(400, 'Mật khẩu mới phải có ít nhất 6 ký tự');
  }
  const pool = getDbPool();
  const found = await pool.query(
    `SELECT id, phone, "fullName" FROM "User" WHERE id = $1 LIMIT 1`,
    [targetUserId],
  );
  if (found.rows.length === 0) {
    throw new ServerHttpError(404, 'Không tìm thấy tài khoản người dùng');
  }
  const u = found.rows[0];
  const hash = await hashPassword(newPassword);
  await pool.query(
    `UPDATE "User" SET "passwordHash" = $1, "tokenVersion" = "tokenVersion" + 1, "updatedAt" = $2 WHERE id = $3`,
    [hash, new Date(), u.id],
  );

  return {
    success: true,
    userId: u.id,
    phone: u.phone,
    fullName: u.fullName,
    message: `Đã đặt lại mật khẩu và thu hồi toàn bộ phiên cũ cho ${u.fullName} (${u.phone})!`,
  };
}
