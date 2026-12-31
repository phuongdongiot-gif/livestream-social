import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import {
  AdminDeleteUserResultDto,
  AdminOverviewDto,
  AdminResetPasswordResultDto,
  AdminUserListItemDto,
  ContestConfigDto,
  DailyStatsPoint,
  LinkVerificationResultDto,
  PaginatedResponse,
  SubmissionDto,
  SubmissionStatus,
  UserRole,
} from 'shared';
import {
  DOMAIN_EVENTS,
  SubmissionReviewedEvent,
  SubmissionsDeletedEvent,
} from '../../domain/events/domain-events';
import {
  AI_VISION_PORT,
  AiVisionPort,
} from '../../domain/ports/ai-vision.port';
import {
  EVENT_BUS_PORT,
  EventBusPort,
} from '../../domain/ports/event-bus.port';
import {
  SUBMISSION_REPOSITORY_PORT,
  SubmissionFilterCriteria,
  SubmissionRepositoryPort,
} from '../../domain/ports/submission-repository.port';
import {
  USER_REPOSITORY_PORT,
  UserRepositoryPort,
} from '../../domain/ports/user-repository.port';
import { STORAGE_SERVICE, StorageService } from '../../domain/storage.port';
import {
  getRecentVietnamDateKeys,
  getVietnamDateKey,
  parseVietnamDateEndUtc,
  parseVietnamDateStartUtc,
} from '../../domain/timezone.util';
import {
  AdminCreateUserDto,
  AdminResetPasswordDto,
  AdminReviewDto,
  AdminSubmissionsQueryDto,
  AdminUpdateUserDto,
  UpdateContestConfigDto,
} from '../../presentation/admin/dto/admin.dto';
import { ContestConfigService } from '../config/contest-config.service';
import { CacheService } from '../../infrastructure/cache/cache.service';
import { LinkVerifierService } from './link-verifier.service';
import { SubmissionsExcelExportService } from './submissions-excel-export.service';

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    @Inject(SUBMISSION_REPOSITORY_PORT)
    private readonly submissionRepo: SubmissionRepositoryPort,
    @Inject(USER_REPOSITORY_PORT)
    private readonly userRepo: UserRepositoryPort,
    @Inject(EVENT_BUS_PORT)
    private readonly eventBus: EventBusPort,
    @Inject(STORAGE_SERVICE)
    private readonly storage: StorageService,
    @Inject(AI_VISION_PORT)
    private readonly aiVision: AiVisionPort,
    private readonly configService: ContestConfigService,
    private readonly excelExportService: SubmissionsExcelExportService,
    private readonly linkVerifier: LinkVerifierService,
    @Optional() private readonly cache?: CacheService,
  ) {}

  async getOverview(): Promise<AdminOverviewDto> {
    const todayVnKey = getVietnamDateKey(new Date());
    const overviewCacheKey = `admin:overview:${todayVnKey}`;
    const computeOverview = async (): Promise<AdminOverviewDto> => {
      const recentDateKeys = getRecentVietnamDateKeys(14);
      const oldestStartUtc = parseVietnamDateStartUtc(recentDateKeys[0]);
      const [stats, config] = await Promise.all([
        this.submissionRepo.getOverviewStats(oldestStartUtc),
        this.configService.getOrCreateDefault(),
      ]);

      const chartMap = new Map<string, DailyStatsPoint>();
      for (const dateKey of recentDateKeys) {
        chartMap.set(dateKey, {
          date: dateKey,
          total: 0,
          approved: 0,
          needsReview: 0,
          rejected: 0,
        });
      }

      for (const row of stats.recentRows) {
        const key = getVietnamDateKey(row.submittedAt);
        const bucket = chartMap.get(key);
        if (!bucket) continue;
        bucket.total += 1;
        if (row.status === SubmissionStatus.APPROVED) bucket.approved += 1;
        else if (row.status === SubmissionStatus.NEEDS_REVIEW)
          bucket.needsReview += 1;
        else if (row.status === SubmissionStatus.REJECTED) bucket.rejected += 1;
      }

      const approvalRate =
        stats.totalSubmissions > 0
          ? Math.round((stats.approvedCount / stats.totalSubmissions) * 1000) /
            10
          : 0;

      const rewardPerSessionVnd = config.rewardPerSessionVnd ?? 60_000;
      const totalPrizePoolVnd = config.totalPrizePoolVnd ?? 100_000_000;
      const estimatedDisbursedVnd = stats.approvedCount * rewardPerSessionVnd;
      const remainingPrizePoolVnd = Math.max(
        0,
        totalPrizePoolVnd - estimatedDisbursedVnd,
      );

      return {
        totalSubmissions: stats.totalSubmissions,
        totalViews: stats.approvedViewsSum,
        needsReviewCount: stats.needsReviewCount,
        approvalRate,
        approvedCount: stats.approvedCount,
        rejectedCount: stats.rejectedCount,
        rewardPerSessionVnd,
        totalPrizePoolVnd,
        estimatedDisbursedVnd,
        remainingPrizePoolVnd,
        dailyChart: Array.from(chartMap.values()),
      };
    };

    return this.cache
      ? this.cache.getOrSet<AdminOverviewDto>(
          overviewCacheKey,
          20,
          computeOverview,
        )
      : computeOverview();
  }

  async getSubmissions(
    query: AdminSubmissionsQueryDto,
  ): Promise<PaginatedResponse<SubmissionDto>> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const criteria = this.toFilterCriteria(query);
    const { total, items } = await this.submissionRepo.findPaginated(
      criteria,
      page,
      pageSize,
    );

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  async getSubmissionById(id: string): Promise<SubmissionDto> {
    const record = await this.submissionRepo.findByIdWithAudit(id);
    if (!record) {
      throw new NotFoundException('Không tìm thấy bài nộp');
    }
    return record;
  }

  async verifySubmissionLink(id: string): Promise<LinkVerificationResultDto> {
    const record = await this.getSubmissionById(id);
    const result = await this.linkVerifier.verifyLiveLink(
      record.channelUrl,
      record.platform,
    );
    this.logger.log(
      `[Task:VerifyLink] submission=${id} platform=${record.platform} reachable=${result.isReachable} matchesPlatform=${result.matchesDeclaredPlatform} http=${result.httpStatus ?? '-'}`,
    );
    return result;
  }

  async analyzeSubmissionWithAi(
    submissionId: string,
    adminId: string,
    mockScenario?: string,
  ): Promise<SubmissionDto> {
    const existing = await this.getSubmissionById(submissionId);
    if (!existing.inLiveImageUrl || !existing.summaryImageUrl) {
      throw new BadRequestException(
        'Bài nộp này chưa có đủ 02 ảnh minh chứng (đang ở Bước 1) nên không thể chạy AI Vision.',
      );
    }

    const inLiveKey = this.extractStorageKey(existing.inLiveImageUrl);
    const summaryKey = this.extractStorageKey(existing.summaryImageUrl);
    if (!inLiveKey || !summaryKey) {
      throw new BadRequestException(
        'Không xác định được đường dẫn lưu trữ ảnh minh chứng.',
      );
    }

    let inLiveFile: { buffer: Buffer; mimeType: string };
    let summaryFile: { buffer: Buffer; mimeType: string };
    try {
      [inLiveFile, summaryFile] = await Promise.all([
        this.storage.readBuffer(inLiveKey),
        this.storage.readBuffer(summaryKey),
      ]);
    } catch {
      throw new BadRequestException(
        'Không thể đọc file ảnh minh chứng trên máy chủ (ảnh có thể đã bị xóa hoặc không còn tồn tại).',
      );
    }

    const config = await this.configService.getOrCreateDefault();
    const aiData = await this.aiVision.analyzeLivestreamProofs({
      userId: adminId,
      inLiveBuffer: inLiveFile.buffer,
      inLiveMimeType: inLiveFile.mimeType,
      summaryBuffer: summaryFile.buffer,
      summaryMimeType: summaryFile.mimeType,
      declaredPlatform: existing.platform,
      projectKeywords: config.projectKeywords,
      mockScenario,
      referenceTime: new Date(existing.submittedAt),
    });

    const parsedEnd = new Date(aiData.live_ended_at_iso);
    const liveEndedAt = Number.isNaN(parsedEnd.getTime())
      ? new Date(existing.liveEndedAt ?? existing.submittedAt)
      : parsedEnd;

    const updated = await this.submissionRepo.updateAiAnalysisWithAudit({
      submissionId: existing.id,
      adminId,
      currentStatus: existing.status,
      aiExtractedData: aiData,
      aiConfidence: aiData.confidence_score,
      tamperingScore: aiData.tampering_suspicion_score,
      hasProjectBranding: aiData.has_project_branding,
      durationMinutes: Math.round(aiData.duration_minutes),
      viewsCount: Math.round(aiData.views_count),
      interactionsCount: Math.round(aiData.interactions_count),
      liveEndedAt,
      note: `Admin chạy AI Vision đọc số liệu riêng lẻ: ${Math.round(aiData.duration_minutes)}p • ${Math.round(aiData.views_count)} views • ${Math.round(aiData.interactions_count)} tương tác`,
    });
    this.logger.log(
      `[Task:AdminAiAnalyze] submission=${existing.id} by admin=${adminId} -> dur=${Math.round(aiData.duration_minutes)}m views=${Math.round(aiData.views_count)} inter=${Math.round(aiData.interactions_count)}`,
    );
    return updated;
  }

  private extractStorageKey(url: string): string | null {
    if (url.startsWith('/uploads/')) {
      return url.slice('/uploads/'.length);
    }
    if (url.startsWith('https://ik.imagekit.io/')) {
      return url;
    }
    const idx = url.indexOf('/submissions/');
    if (idx >= 0) {
      return url.slice(idx + 1);
    }
    return null;
  }

  async reviewSubmission(
    submissionId: string,
    adminId: string,
    dto: AdminReviewDto,
  ): Promise<SubmissionDto> {
    const existing = await this.submissionRepo.findByIdWithAudit(submissionId);
    if (!existing) {
      throw new NotFoundException('Không tìm thấy bài nộp cần duyệt');
    }

    const nextDuration = dto.durationMinutes ?? existing.durationMinutes;
    const nextViews = dto.viewsCount ?? existing.viewsCount;
    const nextInteractions = dto.interactionsCount ?? existing.interactionsCount;
    const nextRejectionReason =
      dto.status === SubmissionStatus.APPROVED
        ? null
        : dto.rejectionReason?.trim() ||
          existing.rejectionReason ||
          'Bị từ chối bởi Admin';

    const changes: Record<string, { before: unknown; after: unknown }> = {};
    if (nextDuration !== existing.durationMinutes) {
      changes.durationMinutes = {
        before: existing.durationMinutes,
        after: nextDuration,
      };
    }
    if (nextViews !== existing.viewsCount) {
      changes.viewsCount = { before: existing.viewsCount, after: nextViews };
    }
    if (nextInteractions !== existing.interactionsCount) {
      changes.interactionsCount = {
        before: existing.interactionsCount,
        after: nextInteractions,
      };
    }
    if (nextRejectionReason !== existing.rejectionReason) {
      changes.rejectionReason = {
        before: existing.rejectionReason,
        after: nextRejectionReason,
      };
    }

    const updated = await this.submissionRepo.reviewWithAudit({
      submissionId,
      adminId,
      oldStatus: existing.status,
      newStatus: dto.status,
      durationMinutes: nextDuration,
      viewsCount: nextViews,
      interactionsCount: nextInteractions,
      rejectionReason: nextRejectionReason,
      changes,
      note:
        dto.note?.trim() ||
        (dto.status === SubmissionStatus.APPROVED
          ? 'Admin đã duyệt hợp lệ'
          : nextRejectionReason || 'Bị từ chối bởi Admin'),
    });

    await Promise.all([
      this.cache?.invalidateLeaderboard(),
      this.cache?.invalidateAdminOverview(),
    ]);

    this.eventBus.publish(
      DOMAIN_EVENTS.SUBMISSION_REVIEWED,
      new SubmissionReviewedEvent(
        submissionId,
        adminId,
        existing.status,
        dto.status,
        changes,
      ),
    );

    return updated;
  }

  async deleteSubmissions(
    ids: string[],
    adminId: string,
  ): Promise<{ deletedCount: number; deletedIds: string[] }> {
    const uniqueIds = Array.from(
      new Set(ids.map((id) => id.trim()).filter(Boolean)),
    );

    if (uniqueIds.length === 0) {
      throw new BadRequestException('Vui lòng chọn ít nhất 01 bài nộp để xóa.');
    }
    if (uniqueIds.length > 100) {
      throw new BadRequestException(
        'Chỉ có thể xóa tối đa 100 bài nộp trong một lần thao tác.',
      );
    }

    const existing = await this.submissionRepo.findManyByIds(uniqueIds);
    if (existing.length === 0) {
      return { deletedCount: 0, deletedIds: [] };
    }

    const deletedIds = existing.map((item) => item.id);
    const deletedCount = await this.submissionRepo.deleteManyByIds(deletedIds);

    // Best-effort cleanup of stored proof images (local disk, ImageKit CDN, or S3)
    const keysToDelete: string[] = [];
    for (const item of existing) {
      for (const url of [item.inLiveImageUrl, item.summaryImageUrl]) {
        if (!url) continue;
        const key = this.extractStorageKey(url);
        if (key) {
          keysToDelete.push(key);
        }
      }
    }

    await Promise.allSettled(
      keysToDelete.map((key) =>
        this.storage.delete(key).catch((err) => {
          this.logger.warn(`Could not delete stored asset ${key}: ${String(err)}`);
        }),
      ),
    );

    await Promise.all([
      this.cache?.invalidateLeaderboard(),
      this.cache?.invalidateAdminOverview(),
      this.cache?.invalidateSummaryPhashes(),
    ]);

    this.eventBus.publish(
      DOMAIN_EVENTS.SUBMISSIONS_DELETED,
      new SubmissionsDeletedEvent(deletedIds, deletedCount, adminId),
    );

    return { deletedCount, deletedIds };
  }

  async exportSubmissionsCsv(query: AdminSubmissionsQueryDto): Promise<string> {
    const criteria = this.toFilterCriteria(query);
    const records = await this.submissionRepo.findAllMatching(criteria);

    const statusLabels: Record<string, string> = {
      [SubmissionStatus.LINK_SUBMITTED]: 'Đã nộp link (chờ ảnh)',
      [SubmissionStatus.APPROVED]: 'Hợp lệ',
      [SubmissionStatus.NEEDS_REVIEW]: 'Chờ duyệt',
      [SubmissionStatus.REJECTED]: 'Từ chối',
      [SubmissionStatus.PENDING_AI]: 'Chờ AI chấm',
    };

    const platformLabels: Record<string, string> = {
      TIKTOK: 'TikTok Live',
      FACEBOOK: 'Facebook Live',
    };

    const config = await this.configService.getOrCreateDefault();
    const rewardPerSession = config.rewardPerSessionVnd ?? 60_000;

    const headers = [
      'STT',
      'Mã bài nộp',
      'Họ tên người chơi',
      'Số điện thoại',
      'Mã nhân viên',
      'Nền tảng',
      'Link kênh LIVE',
      'Thời lượng (phút)',
      'Lượt xem',
      'Tương tác',
      'Điểm quy đổi',
      'Thưởng dự kiến (VNĐ)',
      'Độ tin cậy AI',
      'Nghi ngờ chỉnh sửa',
      'Content / #Hashtag dự án',
      'Trạng thái',
      'Lý do từ chối / Ghi chú',
      'Kết thúc LIVE (UTC+7)',
      'Thời gian nộp (UTC+7)',
      'Người duyệt',
    ];

    const lines = [headers.map((c) => this.escapeCsvCell(c)).join(',')];

    records.forEach((r, idx) => {
      const score =
        r.status === SubmissionStatus.APPROVED
          ? r.viewsCount + r.interactionsCount * 5 + 500
          : 0;
      const rewardVnd =
        r.status === SubmissionStatus.APPROVED ? rewardPerSession : 0;

      const row = [
        String(idx + 1),
        r.id,
        r.user?.fullName ?? '',
        r.user?.phone ?? '',
        r.user?.employeeCode ?? '',
        platformLabels[r.platform] ?? r.platform,
        r.channelUrl,
        String(r.durationMinutes),
        String(r.viewsCount),
        String(r.interactionsCount),
        String(score),
        String(rewardVnd),
        `${Math.round(r.aiConfidence * 100)}%`,
        `${Math.round(r.tamperingScore * 100)}%`,
        r.hasProjectBranding ? 'Có' : 'Không',
        statusLabels[r.status] ?? r.status,
        r.rejectionReason ?? '',
        r.liveEndedAt ? this.formatVnDateTime(r.liveEndedAt) : 'Chưa nộp ảnh',
        this.formatVnDateTime(r.submittedAt),
        r.reviewedBy?.fullName ?? '',
      ];
      lines.push(row.map((c) => this.escapeCsvCell(c)).join(','));
    });

    this.logger.log(
      `[Task:ExportCSV] Generated CSV for ${records.length} submissions`,
    );
    return '\uFEFF' + lines.join('\r\n');
  }

  async exportSubmissionsXlsx(
    query: AdminSubmissionsQueryDto,
  ): Promise<Buffer> {
    const startedAt = Date.now();
    const criteria = this.toFilterCriteria(query);
    const [records, config] = await Promise.all([
      this.submissionRepo.findAllMatching(criteria),
      this.configService.getOrCreateDefault(),
    ]);
    const buffer = await this.excelExportService.buildWorkbookBuffer(records, {
      contestName: config.contestName,
      rewardPerSessionVnd: config.rewardPerSessionVnd,
      totalPrizePoolVnd: config.totalPrizePoolVnd,
      durationAwardVnd: config.durationAwardVnd,
    });
    this.logger.log(
      `[Task:ExportXLSX] Generated Excel workbook rows=${records.length} size=${Math.round(buffer.length / 1024)}KB (${Date.now() - startedAt}ms)`,
    );
    return buffer;
  }

  private formatVnDateTime(iso: string): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(d);
    const get = (type: string) =>
      parts.find((p) => p.type === type)?.value ?? '';
    return `${get('day')}/${get('month')}/${get('year')} ${get('hour')}:${get('minute')}`;
  }

  async listUsers(
    search?: string,
    role?: UserRole,
  ): Promise<AdminUserListItemDto[]> {
    return this.userRepo.listUsersWithStats(search, role);
  }

  async createUser(
    dto: AdminCreateUserDto,
    adminId: string,
  ): Promise<AdminUserListItemDto> {
    const normalizedPhone = dto.phone.trim();
    const existing = await this.userRepo.findByPhone(normalizedPhone);
    if (existing) {
      throw new ConflictException('Số điện thoại này đã được đăng ký');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const role = dto.role ?? UserRole.CONTESTANT;
    const created = await this.userRepo.create({
      phone: normalizedPhone,
      fullName: dto.fullName.trim(),
      employeeCode: dto.employeeCode?.trim() || null,
      role,
      passwordHash,
    });

    this.logger.log(
      `[Task:AdminCreateUser] Created id=${created.id} phone=${created.phone} name="${created.fullName}" role=${created.role} by admin=${adminId}`,
    );

    return {
      id: created.id,
      phone: created.phone,
      fullName: created.fullName,
      employeeCode: created.employeeCode,
      role: created.role,
      createdAt: created.createdAt.toISOString(),
      submissionsCount: 0,
      approvedSessionsCount: 0,
    };
  }

  async updateUser(
    targetUserId: string,
    dto: AdminUpdateUserDto,
    adminId: string,
  ): Promise<AdminUserListItemDto> {
    const existing = await this.userRepo.findById(targetUserId);
    if (!existing) {
      throw new NotFoundException('Không tìm thấy tài khoản người dùng');
    }

    const normalizedPhone = dto.phone.trim();
    if (normalizedPhone !== existing.phone) {
      const conflict = await this.userRepo.findByPhone(normalizedPhone);
      if (conflict && conflict.id !== existing.id) {
        throw new ConflictException('Số điện thoại này đã được sử dụng bởi tài khoản khác');
      }
    }

    // Security guardrails: prevent self-demotion & prevent removing the last Admin
    if (
      existing.id === adminId &&
      existing.role === UserRole.ADMIN &&
      dto.role !== UserRole.ADMIN
    ) {
      throw new BadRequestException(
        'Bạn không thể tự hạ quyền Quản trị viên của chính mình.',
      );
    }
    if (existing.role === UserRole.ADMIN && dto.role !== UserRole.ADMIN) {
      const adminCount = await this.userRepo.countByRole(UserRole.ADMIN);
      if (adminCount <= 1) {
        throw new BadRequestException(
          'Hệ thống cần ít nhất 01 tài khoản Quản trị viên hoạt động.',
        );
      }
    }

    const revokeSessions =
      existing.role !== dto.role || existing.phone !== normalizedPhone;

    const updated = await this.userRepo.updateProfile(existing.id, {
      phone: normalizedPhone,
      fullName: dto.fullName.trim(),
      employeeCode: dto.employeeCode?.trim() || null,
      role: dto.role,
      revokeSessions,
    });

    await Promise.all([
      this.cache?.invalidateLeaderboard(),
      this.cache?.invalidateAuthUser(existing.id),
    ]);

    this.logger.log(
      `[Task:AdminUpdateUser] Updated id=${updated.id} phone=${updated.phone} name="${updated.fullName}" role=${existing.role}->${updated.role} revokeSessions=${revokeSessions} by admin=${adminId}`,
    );

    const list = await this.userRepo.listUsersWithStats(updated.phone);
    const matched = list.find((item) => item.id === updated.id);
    return (
      matched ?? {
        id: updated.id,
        phone: updated.phone,
        fullName: updated.fullName,
        employeeCode: updated.employeeCode,
        role: updated.role,
        createdAt: updated.createdAt.toISOString(),
        submissionsCount: 0,
        approvedSessionsCount: 0,
      }
    );
  }

  async deleteUser(
    targetUserId: string,
    adminId: string,
  ): Promise<AdminDeleteUserResultDto> {
    if (targetUserId === adminId) {
      throw new BadRequestException(
        'Bạn không thể tự xóa tài khoản Quản trị viên đang đăng nhập.',
      );
    }

    const existing = await this.userRepo.findById(targetUserId);
    if (!existing) {
      throw new NotFoundException('Không tìm thấy tài khoản người dùng');
    }

    if (existing.role === UserRole.ADMIN) {
      const adminCount = await this.userRepo.countByRole(UserRole.ADMIN);
      if (adminCount <= 1) {
        throw new BadRequestException(
          'Không thể xóa tài khoản Quản trị viên duy nhất còn lại.',
        );
      }
    }

    const { deletedSubmissionsCount, imageUrls } =
      await this.userRepo.deleteUserAndCollectAssets(existing.id);

    const keysToDelete = imageUrls
      .map((url) => this.extractStorageKey(url))
      .filter((k): k is string => Boolean(k));

    if (keysToDelete.length > 0) {
      await Promise.allSettled(
        keysToDelete.map((key) =>
          this.storage.delete(key).catch((err) => {
            this.logger.warn(
              `Could not delete asset ${key} for deleted user ${existing.id}: ${String(err)}`,
            );
          }),
        ),
      );
    }

    await Promise.all([
      this.cache?.invalidateLeaderboard(),
      this.cache?.invalidateAdminOverview(),
      this.cache?.invalidateAuthUser(existing.id),
      this.cache?.invalidateSummaryPhashes(),
    ]);

    this.logger.log(
      `[Task:AdminDeleteUser] Deleted id=${existing.id} phone=${existing.phone} name="${existing.fullName}" submissions=${deletedSubmissionsCount} assets=${keysToDelete.length} by admin=${adminId}`,
    );

    return {
      success: true,
      userId: existing.id,
      phone: existing.phone,
      fullName: existing.fullName,
      deletedSubmissionsCount,
      message: `Đã xóa tài khoản ${existing.fullName} (${existing.phone}) cùng ${deletedSubmissionsCount} bài nộp liên quan.`,
    };
  }

  async resetUserPassword(
    targetUserId: string,
    dto: AdminResetPasswordDto,
  ): Promise<AdminResetPasswordResultDto> {
    const user = await this.userRepo.findById(targetUserId);
    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản người dùng');
    }

    const nextHash = await bcrypt.hash(dto.newPassword, 10);
    await this.userRepo.updatePasswordHash(user.id, nextHash);
    await this.cache?.invalidateAuthUser(user.id);
    this.logger.log(
      `[Task:AdminResetPassword] Reset password & revoked sessions for phone=${user.phone} name="${user.fullName}"`,
    );

    return {
      success: true,
      userId: user.id,
      phone: user.phone,
      fullName: user.fullName,
      message: `Đã đặt lại mật khẩu và thu hồi toàn bộ phiên cũ cho ${user.fullName} (${user.phone})!`,
    };
  }

  async getConfig(): Promise<ContestConfigDto> {
    const config = await this.configService.getOrCreateDefault();
    return {
      id: config.id,
      contestName: config.contestName,
      projectName: config.projectName,
      maxSessionsPerDay: config.maxSessionsPerDay,
      minDurationMinutes: config.minDurationMinutes,
      submitWindowHours: config.submitWindowHours,
      projectKeywords: config.projectKeywords,
      manualReviewAll: config.manualReviewAll,
      rewardPerSessionVnd: config.rewardPerSessionVnd,
      totalPrizePoolVnd: config.totalPrizePoolVnd,
      durationAwardVnd: config.durationAwardVnd,
      contestStartAt: config.contestStartAt
        ? config.contestStartAt.toISOString()
        : null,
      contestEndAt: config.contestEndAt
        ? config.contestEndAt.toISOString()
        : null,
      enforceContestWindow: config.enforceContestWindow,
      updatedAt: config.updatedAt.toISOString(),
    };
  }

  async updateConfig(dto: UpdateContestConfigDto): Promise<ContestConfigDto> {
    const cleanedKeywords = dto.projectKeywords
      .map((k) => k.trim())
      .filter(Boolean);

    const parseOptionalDate = (val?: string | null): Date | null | undefined => {
      if (val === undefined) return undefined;
      if (val === null || val.trim() === '') return null;
      const d = new Date(val);
      if (Number.isNaN(d.getTime())) {
        throw new BadRequestException(
          'Định dạng thời gian bắt đầu / kết thúc cuộc thi không hợp lệ.',
        );
      }
      return d;
    };

    const parsedStart = parseOptionalDate(dto.contestStartAt);
    const parsedEnd = parseOptionalDate(dto.contestEndAt);
    if (parsedStart && parsedEnd && parsedEnd <= parsedStart) {
      throw new BadRequestException(
        'Thời gian kết thúc cuộc thi phải sau thời gian bắt đầu.',
      );
    }

    const updated = await this.configService.updateConfig({
      contestName: dto.contestName,
      projectName: dto.projectName,
      maxSessionsPerDay: dto.maxSessionsPerDay,
      minDurationMinutes: dto.minDurationMinutes,
      submitWindowHours: dto.submitWindowHours,
      projectKeywords: cleanedKeywords,
      manualReviewAll: dto.manualReviewAll,
      rewardPerSessionVnd: dto.rewardPerSessionVnd,
      totalPrizePoolVnd: dto.totalPrizePoolVnd,
      durationAwardVnd: dto.durationAwardVnd,
      contestStartAt: parsedStart,
      contestEndAt: parsedEnd,
      enforceContestWindow: dto.enforceContestWindow,
    });
    return {
      id: updated.id,
      contestName: updated.contestName,
      projectName: updated.projectName,
      maxSessionsPerDay: updated.maxSessionsPerDay,
      minDurationMinutes: updated.minDurationMinutes,
      submitWindowHours: updated.submitWindowHours,
      projectKeywords: updated.projectKeywords,
      manualReviewAll: updated.manualReviewAll,
      rewardPerSessionVnd: updated.rewardPerSessionVnd,
      totalPrizePoolVnd: updated.totalPrizePoolVnd,
      durationAwardVnd: updated.durationAwardVnd,
      contestStartAt: updated.contestStartAt
        ? updated.contestStartAt.toISOString()
        : null,
      contestEndAt: updated.contestEndAt
        ? updated.contestEndAt.toISOString()
        : null,
      enforceContestWindow: updated.enforceContestWindow,
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  private toFilterCriteria(
    query: AdminSubmissionsQueryDto,
  ): SubmissionFilterCriteria {
    return {
      status: query.status,
      platform: query.platform,
      submittedFromUtc:
        query.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(query.dateFrom)
          ? parseVietnamDateStartUtc(query.dateFrom)
          : undefined,
      submittedToUtc:
        query.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(query.dateTo)
          ? parseVietnamDateEndUtc(query.dateTo)
          : undefined,
      search: query.search,
    };
  }

  private escapeCsvCell(value: string): string {
    let str = String(value ?? '');
    // Neutralize Excel/CSV formula injection (=, +, -, @, tab, CR)
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }
}
