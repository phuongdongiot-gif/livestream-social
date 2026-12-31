import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  AiExtractedData,
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_FILE_SIZE_BYTES,
  MySubmissionsResponse,
  Platform,
  SubmissionDto,
  SubmissionStatus,
} from 'shared';
import {
  DOMAIN_EVENTS,
  SubmissionEvaluatedEvent,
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
  IMAGE_HASH_PORT,
  ImageHashPort,
} from '../../domain/ports/image-hash.port';
import {
  SUBMISSION_REPOSITORY_PORT,
  SubmissionRepositoryPort,
} from '../../domain/ports/submission-repository.port';
import { RuleEngine } from '../../domain/rule-engine.service';
import { STORAGE_SERVICE, StorageService } from '../../domain/storage.port';
import { getVietnamDayRange } from '../../domain/timezone.util';
import { CacheService } from '../../infrastructure/cache/cache.service';
import { ContestConfigService } from '../config/contest-config.service';
import { MonitoringService } from '../monitoring/monitoring.service';
import type {
  RegisterLiveLinkCommand,
  SubmitLivestreamCommand,
  SubmitProofCommand,
  UploadedMulterFile,
} from '../types';

export type {
  RegisterLiveLinkCommand,
  SubmitLivestreamCommand,
  SubmitProofCommand,
  UploadedMulterFile,
};

@Injectable()
export class SubmissionsService {
  private readonly logger = new Logger(SubmissionsService.name);
  private readonly ruleEngine = new RuleEngine();
  private readonly userSubmissionLocks = new Map<string, Promise<unknown>>();
  private readonly maxConcurrentProofPipelines = Math.max(
    1,
    Number(process.env.MAX_CONCURRENT_PROOF_PIPELINES || 4),
  );
  private activeProofPipelines = 0;
  private readonly proofPipelineWaiters: Array<() => void> = [];

  constructor(
    @Inject(SUBMISSION_REPOSITORY_PORT)
    private readonly submissionRepo: SubmissionRepositoryPort,
    @Inject(STORAGE_SERVICE)
    private readonly storage: StorageService,
    @Inject(IMAGE_HASH_PORT)
    private readonly imageHash: ImageHashPort,
    @Inject(AI_VISION_PORT)
    private readonly aiVision: AiVisionPort,
    @Inject(EVENT_BUS_PORT)
    private readonly eventBus: EventBusPort,
    private readonly configService: ContestConfigService,
    @Optional() private readonly monitoringService?: MonitoringService,
    @Optional() private readonly cache?: CacheService,
  ) {}

  async createSubmission(
    cmd: SubmitLivestreamCommand,
  ): Promise<SubmissionDto & { todayCount: number; maxPerDay: number }> {
    return this.withUserLock(cmd.userId, () => this.processSubmission(cmd));
  }

  /**
   * Step 1 (B1): Register a LIVE session link before/during livestreaming.
   * Reserves one of the daily slots (Phiên 1..N) in LINK_SUBMITTED state.
   */
  async registerLiveLink(
    cmd: RegisterLiveLinkCommand,
  ): Promise<SubmissionDto & { todayCount: number; maxPerDay: number }> {
    return this.withUserLock(cmd.userId, () => this.processRegisterLiveLink(cmd));
  }

  /**
   * Step 2 (B2): Upload the 2 proof screenshots for an existing LINK_SUBMITTED session.
   */
  async submitProofForSession(
    cmd: SubmitProofCommand,
  ): Promise<SubmissionDto & { todayCount: number; maxPerDay: number }> {
    return this.withUserLock(cmd.userId, () =>
      this.processProofForSession(cmd),
    );
  }

  private async processRegisterLiveLink(
    cmd: RegisterLiveLinkCommand,
  ): Promise<SubmissionDto & { todayCount: number; maxPerDay: number }> {
    const now = new Date();
    const config = await this.configService.getOrCreateDefault();
    this.assertContestWindowOpen(config, now);
    const vnRange = getVietnamDayRange(now);

    const activeSessions =
      await this.submissionRepo.findUserActiveSessionsInRange(
        cmd.userId,
        vnRange.startUtc,
        vnRange.endUtc,
      );

    const validCompletedCount = activeSessions.filter(
      (s) =>
        s.status === SubmissionStatus.APPROVED ||
        s.status === SubmissionStatus.NEEDS_REVIEW,
    ).length;

    const slotMap = this.assignSlotsMap(activeSessions, config.maxSessionsPerDay);
    const trimmedUrl = cmd.channelUrl.trim();

    if (cmd.sessionSlot !== undefined) {
      if (cmd.sessionSlot < 1 || cmd.sessionSlot > config.maxSessionsPerDay) {
        throw new BadRequestException(
          `Số thứ tự phiên phải từ 1 đến ${config.maxSessionsPerDay}.`,
        );
      }
      const existingInSlot = slotMap.get(cmd.sessionSlot);
      if (existingInSlot) {
        if (existingInSlot.status === SubmissionStatus.LINK_SUBMITTED) {
          const updated = await this.submissionRepo.updateLiveLinkWithAudit({
            submissionId: existingInSlot.id,
            userId: cmd.userId,
            platform: cmd.platform,
            channelUrl: trimmedUrl,
          });
          this.logger.log(
            `[Task:RegisterLink] Updated link for submission=${updated.id} slot=${cmd.sessionSlot} platform=${cmd.platform} user=${cmd.userId}`,
          );
          return {
            ...updated,
            todayCount: validCompletedCount,
            maxPerDay: config.maxSessionsPerDay,
          };
        }
        throw new BadRequestException(
          `Phiên ${cmd.sessionSlot} hôm nay đã nộp minh chứng rồi. Vui lòng chọn phiên khác.`,
        );
      }
    }

    if (activeSessions.length >= config.maxSessionsPerDay) {
      throw new BadRequestException(
        `Bạn đã dùng hết 0${config.maxSessionsPerDay} phiên LIVE trong hôm nay.`,
      );
    }

    let targetSlot = cmd.sessionSlot;
    if (targetSlot === undefined) {
      for (let i = 1; i <= config.maxSessionsPerDay; i++) {
        if (!slotMap.has(i)) {
          targetSlot = i;
          break;
        }
      }
    }

    const created = await this.submissionRepo.createLiveLinkWithAudit({
      userId: cmd.userId,
      platform: cmd.platform,
      channelUrl: trimmedUrl,
      sessionSlot: targetSlot ?? activeSessions.length + 1,
      linkSubmittedAt: now,
      submittedAt: now,
    });

    await this.cache?.invalidateAdminOverview();
    this.logger.log(
      `[Task:RegisterLink] Created Step-1 submission=${created.id} slot=${targetSlot ?? activeSessions.length + 1} platform=${cmd.platform} user=${cmd.userId}`,
    );

    return {
      ...created,
      todayCount: validCompletedCount,
      maxPerDay: config.maxSessionsPerDay,
    };
  }

  private async processProofForSession(
    cmd: SubmitProofCommand,
  ): Promise<SubmissionDto & { todayCount: number; maxPerDay: number }> {
    const existing = await this.submissionRepo.findByIdWithAudit(
      cmd.submissionId,
    );
    if (!existing) {
      throw new NotFoundException('Không tìm thấy phiên LIVE đã đăng ký.');
    }
    if (existing.userId !== cmd.userId) {
      throw new ForbiddenException(
        'Bạn không có quyền nộp minh chứng cho phiên LIVE này.',
      );
    }
    if (existing.status !== SubmissionStatus.LINK_SUBMITTED) {
      throw new BadRequestException(
        'Phiên LIVE này đã hoàn tất nộp minh chứng trước đó.',
      );
    }

    const platform = cmd.platform ?? existing.platform;
    const channelUrl = (cmd.channelUrl ?? existing.channelUrl).trim();
    const analyzed = await this.withProofPipelineSlot(() =>
      this.analyzeAndEvaluateProofs({
        userId: cmd.userId,
        platform,
        inLiveImage: cmd.inLiveImage,
        summaryImage: cmd.summaryImage,
        mockScenario: cmd.mockScenario,
        excludeSubmissionId: existing.id,
        canUseCachedPhashes: !existing.summaryImagePhash,
      }),
    );

    const updated = await this.submissionRepo.completeProofWithAudit({
      submissionId: existing.id,
      userId: cmd.userId,
      platform,
      channelUrl,
      inLiveImageUrl: analyzed.inLiveUrl,
      summaryImageUrl: analyzed.summaryUrl,
      summaryImagePhash: analyzed.summaryPhash,
      aiExtractedData: analyzed.aiData,
      aiConfidence: analyzed.aiData.confidence_score,
      tamperingScore: analyzed.aiData.tampering_suspicion_score,
      hasProjectBranding: analyzed.aiData.has_project_branding,
      durationMinutes: Math.round(analyzed.aiData.duration_minutes),
      viewsCount: Math.round(analyzed.aiData.views_count),
      interactionsCount: Math.round(analyzed.aiData.interactions_count),
      liveEndedAt: analyzed.evaluation.liveEndedAt,
      proofSubmittedAt: analyzed.submittedAt,
      status: analyzed.evaluation.status,
      rejectionReason: analyzed.evaluation.rejectionReason,
      auditAction: 'AUTO_EVALUATED',
      auditChanges: {
        ruleTriggered: analyzed.evaluation.ruleTriggered,
        isDuplicatePhash: analyzed.dupCheck.isDuplicate,
        duplicateDistance: analyzed.dupCheck.distance,
        aiConfidence: analyzed.aiData.confidence_score,
        tamperingScore: analyzed.aiData.tampering_suspicion_score,
      },
      auditNote:
        analyzed.evaluation.advisoryNote ||
        analyzed.evaluation.rejectionReason ||
        'Hệ thống tự động chấm hợp lệ',
    });

    await Promise.all([
      this.cache?.invalidateAdminOverview(),
      this.cache?.invalidateSummaryPhashes(),
      analyzed.evaluation.status === SubmissionStatus.APPROVED
        ? this.cache?.invalidateLeaderboard()
        : Promise.resolve(),
    ]);

    this.eventBus.publish(
      DOMAIN_EVENTS.SUBMISSION_EVALUATED,
      new SubmissionEvaluatedEvent(
        updated.id,
        cmd.userId,
        analyzed.evaluation.status,
        analyzed.evaluation.ruleTriggered,
        analyzed.dupCheck.isDuplicate,
        analyzed.aiData.tampering_suspicion_score,
        analyzed.aiData.confidence_score,
      ),
    );

    const newTodayCount =
      analyzed.evaluation.status === SubmissionStatus.APPROVED ||
      analyzed.evaluation.status === SubmissionStatus.NEEDS_REVIEW
        ? analyzed.validSessionsTodayCount + 1
        : analyzed.validSessionsTodayCount;

    return {
      ...updated,
      todayCount: newTodayCount,
      maxPerDay: analyzed.config.maxSessionsPerDay,
    };
  }

  private async processSubmission(
    cmd: SubmitLivestreamCommand,
  ): Promise<SubmissionDto & { todayCount: number; maxPerDay: number }> {
    const analyzed = await this.withProofPipelineSlot(() =>
      this.analyzeAndEvaluateProofs({
        userId: cmd.userId,
        platform: cmd.platform,
        inLiveImage: cmd.inLiveImage,
        summaryImage: cmd.summaryImage,
        mockScenario: cmd.mockScenario,
        canUseCachedPhashes: true,
      }),
    );

    // Pick next available slot for 1-shot submissions so they align with the 3-slot tracker
    const vnRange = getVietnamDayRange(analyzed.submittedAt);
    const activeSessions =
      await this.submissionRepo.findUserActiveSessionsInRange(
        cmd.userId,
        vnRange.startUtc,
        vnRange.endUtc,
      );
    const slotMap = this.assignSlotsMap(
      activeSessions,
      analyzed.config.maxSessionsPerDay,
    );
    let assignedSlot: number | null = cmd.sessionSlot ?? null;
    if (assignedSlot === null) {
      for (let i = 1; i <= analyzed.config.maxSessionsPerDay; i++) {
        if (!slotMap.has(i)) {
          assignedSlot = i;
          break;
        }
      }
    }

    const created = await this.submissionRepo.createWithAudit({
      userId: cmd.userId,
      platform: cmd.platform,
      channelUrl: cmd.channelUrl.trim(),
      sessionSlot: assignedSlot,
      linkSubmittedAt: analyzed.submittedAt,
      proofSubmittedAt: analyzed.submittedAt,
      inLiveImageUrl: analyzed.inLiveUrl,
      summaryImageUrl: analyzed.summaryUrl,
      summaryImagePhash: analyzed.summaryPhash,
      aiExtractedData: analyzed.aiData,
      aiConfidence: analyzed.aiData.confidence_score,
      tamperingScore: analyzed.aiData.tampering_suspicion_score,
      hasProjectBranding: analyzed.aiData.has_project_branding,
      durationMinutes: Math.round(analyzed.aiData.duration_minutes),
      viewsCount: Math.round(analyzed.aiData.views_count),
      interactionsCount: Math.round(analyzed.aiData.interactions_count),
      liveEndedAt: analyzed.evaluation.liveEndedAt,
      submittedAt: analyzed.submittedAt,
      status: analyzed.evaluation.status,
      rejectionReason: analyzed.evaluation.rejectionReason,
      auditAction: 'AUTO_EVALUATED',
      auditChanges: {
        ruleTriggered: analyzed.evaluation.ruleTriggered,
        isDuplicatePhash: analyzed.dupCheck.isDuplicate,
        duplicateDistance: analyzed.dupCheck.distance,
        aiConfidence: analyzed.aiData.confidence_score,
        tamperingScore: analyzed.aiData.tampering_suspicion_score,
      },
      auditNote:
        analyzed.evaluation.advisoryNote ||
        analyzed.evaluation.rejectionReason ||
        'Hệ thống tự động chấm hợp lệ',
    });

    await Promise.all([
      this.cache?.invalidateAdminOverview(),
      this.cache?.invalidateSummaryPhashes(),
      analyzed.evaluation.status === SubmissionStatus.APPROVED
        ? this.cache?.invalidateLeaderboard()
        : Promise.resolve(),
    ]);

    this.eventBus.publish(
      DOMAIN_EVENTS.SUBMISSION_EVALUATED,
      new SubmissionEvaluatedEvent(
        created.id,
        cmd.userId,
        analyzed.evaluation.status,
        analyzed.evaluation.ruleTriggered,
        analyzed.dupCheck.isDuplicate,
        analyzed.aiData.tampering_suspicion_score,
        analyzed.aiData.confidence_score,
      ),
    );

    const newTodayCount =
      analyzed.evaluation.status === SubmissionStatus.APPROVED ||
      analyzed.evaluation.status === SubmissionStatus.NEEDS_REVIEW
        ? analyzed.validSessionsTodayCount + 1
        : analyzed.validSessionsTodayCount;

    return {
      ...created,
      todayCount: newTodayCount,
      maxPerDay: analyzed.config.maxSessionsPerDay,
    };
  }

  private async analyzeAndEvaluateProofs(params: {
    userId: string;
    platform: Platform;
    inLiveImage?: UploadedMulterFile;
    summaryImage?: UploadedMulterFile;
    mockScenario?: string;
    excludeSubmissionId?: string;
    canUseCachedPhashes?: boolean;
  }) {
    this.validateImageFile(params.inLiveImage, 'Ảnh đang LIVE (inLiveImage)');
    this.validateImageFile(
      params.summaryImage,
      'Ảnh báo cáo tổng kết (summaryImage)',
    );

    const inLiveFile = params.inLiveImage!;
    const summaryFile = params.summaryImage!;
    const submittedAt = new Date();
    const pipelineStart = Date.now();

    this.logger.log(
      `[Task:ProofPipeline] Start user=${params.userId} platform=${params.platform} inLive=${Math.round(inLiveFile.size / 1024)}KB summary=${Math.round(summaryFile.size / 1024)}KB`,
    );

    const [sanitizedInLive, sanitizedSummary] = await Promise.all([
      this.imageHash.validateAndSanitizeImage(inLiveFile.buffer),
      this.imageHash.validateAndSanitizeImage(summaryFile.buffer),
    ]);

    const config = await this.configService.getOrCreateDefault();
    this.assertContestWindowOpen(config, submittedAt);

    // Anti-spam guard: cap total proof upload attempts per user per VN day (including REJECTED retries)
    // BEFORE running image hashing/storage/Gemini AI to block abuse & quota-burning bots.
    const vnRangeEarly = getVietnamDayRange(submittedAt);
    const maxDailyAttempts = Math.max(10, config.maxSessionsPerDay * 3);
    const totalAttemptsToday =
      await this.submissionRepo.countUserTotalProofAttemptsInRange(
        params.userId,
        vnRangeEarly.startUtc,
        vnRangeEarly.endUtc,
      );
    if (totalAttemptsToday >= maxDailyAttempts) {
      throw new BadRequestException(
        `Bạn đã đạt giới hạn chống spam tối đa ${maxDailyAttempts} lượt gửi minh chứng trong hôm nay. Vui lòng thử lại vào ngày mai.`,
      );
    }

    let summaryPhash: string;
    try {
      summaryPhash = await this.imageHash.computeDHash(sanitizedSummary.buffer);
    } catch {
      throw new BadRequestException(
        'Không thể đọc định dạng ảnh báo cáo tổng kết. Vui lòng tải lên ảnh JPG, PNG hoặc WebP hợp lệ.',
      );
    }

    const existingHashes =
      params.canUseCachedPhashes && this.cache
        ? await this.cache.getOrSet<string[]>(
            'submissions:phashes',
            60,
            () => this.submissionRepo.findAllSummaryPhashes(),
          )
        : await this.submissionRepo.findAllSummaryPhashes(
            params.excludeSubmissionId,
          );
    const dupCheck = this.imageHash.findDuplicate(summaryPhash, existingHashes);
    this.logger.log(
      `[Task:pHash] hash=${summaryPhash} compared=${existingHashes.length} dup=${dupCheck.isDuplicate}${dupCheck.distance !== null ? ` dist=${dupCheck.distance}` : ''}`,
    );

    const folder = `submissions/${params.userId}`;
    const uploadStart = Date.now();
    const [inLiveUploaded, summaryUploaded] = await Promise.all([
      this.storage.upload({
        buffer: sanitizedInLive.buffer,
        originalName: inLiveFile.originalname,
        mimeType: sanitizedInLive.mimeType,
        folder,
      }),
      this.storage.upload({
        buffer: sanitizedSummary.buffer,
        originalName: summaryFile.originalname,
        mimeType: sanitizedSummary.mimeType,
        folder,
      }),
    ]);
    this.logger.log(
      `[Task:Storage] Uploaded 2 proof images (${Date.now() - uploadStart}ms) folder=${folder}`,
    );

    const vnRange = getVietnamDayRange(submittedAt);
    const validSessionsTodayCount =
      await this.submissionRepo.countUserValidSessionsInRange(
        params.userId,
        vnRange.startUtc,
        vnRange.endUtc,
      );

    // Cost-saving optimization: skip paid Gemini AI call when pHash already detected duplicate image
    // or when daily 3/3 spam cap is already reached!
    if (
      dupCheck.isDuplicate ||
      validSessionsTodayCount >= config.maxSessionsPerDay
    ) {
      const fastFallbackAi: AiExtractedData = {
        platform_detected: params.platform,
        duration_minutes: 0,
        views_count: 0,
        interactions_count: 0,
        live_ended_at_iso: submittedAt.toISOString(),
        has_project_branding: true,
        tampering_suspicion_score: 0,
        confidence_score: 1,
        notes: dupCheck.isDuplicate
          ? 'Bỏ qua gọi AI (tiết kiệm token) vì ảnh báo cáo trùng pHash với bài đã nộp trước đó.'
          : 'Bỏ qua gọi AI (tiết kiệm token) vì đã vượt quá giới hạn phiên/ngày.',
      };

      const evaluation = this.ruleEngine.evaluate({
        aiData: fastFallbackAi,
        isDuplicateImage: dupCheck.isDuplicate,
        validSessionsTodayCount,
        submittedAt,
        config: {
          maxSessionsPerDay: config.maxSessionsPerDay,
          minDurationMinutes: config.minDurationMinutes,
          submitWindowHours: config.submitWindowHours,
          manualReviewAll: config.manualReviewAll,
        },
      });

      return {
        submittedAt,
        config,
        summaryPhash,
        dupCheck,
        inLiveUrl: inLiveUploaded.url,
        summaryUrl: summaryUploaded.url,
        aiData: fastFallbackAi,
        validSessionsTodayCount,
        evaluation,
      };
    }

    // Check AI Quota Circuit Breaker BEFORE calling Gemini Vision
    const aiGuard = this.monitoringService
      ? await this.monitoringService.getAiQuotaGuardStatus(config)
      : null;

    if (aiGuard?.effectivePaused) {
      this.logger.warn(
        `AI Vision bypassed (${aiGuard.pauseReasonCode}): routing user ${params.userId} submission to manual review`,
      );

      const fallbackAiData: AiExtractedData = {
        platform_detected: params.platform,
        duration_minutes: 0,
        views_count: 0,
        interactions_count: 0,
        live_ended_at_iso: submittedAt.toISOString(),
        has_project_branding: false,
        tampering_suspicion_score: 0,
        confidence_score: 0,
        notes:
          aiGuard.pauseReason ||
          'AI Vision đang tạm dừng — chuyển sang Ban Tổ Chức kiểm duyệt thủ công.',
      };

      const isDailyCapExceeded =
        validSessionsTodayCount >= config.maxSessionsPerDay;
      const dupWarning = dupCheck.isDuplicate
        ? ' • Cảnh báo pHash: Ảnh báo cáo tổng kết đã từng xuất hiện trước đó!'
        : '';

      const evaluation = isDailyCapExceeded
        ? {
            status: SubmissionStatus.REJECTED,
            rejectionReason: `Đã vượt quá giới hạn 0${config.maxSessionsPerDay} phiên/ngày`,
            advisoryNote: `Vượt quá giới hạn 0${config.maxSessionsPerDay} phiên/ngày`,
            ruleTriggered: 'DAILY_LIMIT_EXCEEDED',
            liveEndedAt: submittedAt,
          }
        : {
            status: SubmissionStatus.NEEDS_REVIEW,
            rejectionReason: null,
            advisoryNote: `${aiGuard.pauseReason || 'AI Vision đang tạm dừng'} — Vui lòng xem 02 ảnh và nhập số liệu thủ công.${dupWarning}`,
            ruleTriggered: aiGuard.pauseReasonCode ?? 'AI_PAUSED',
            liveEndedAt: submittedAt,
          };

      return {
        submittedAt,
        config,
        summaryPhash,
        dupCheck,
        inLiveUrl: inLiveUploaded.url,
        summaryUrl: summaryUploaded.url,
        aiData: fallbackAiData,
        validSessionsTodayCount,
        evaluation,
      };
    }

    const aiData = await this.aiVision.analyzeLivestreamProofs({
      userId: params.userId,
      inLiveBuffer: sanitizedInLive.buffer,
      inLiveMimeType: sanitizedInLive.mimeType,
      summaryBuffer: sanitizedSummary.buffer,
      summaryMimeType: sanitizedSummary.mimeType,
      declaredPlatform: params.platform,
      projectKeywords: config.projectKeywords,
      mockScenario: params.mockScenario,
      referenceTime: submittedAt,
    });

    const evaluation = this.ruleEngine.evaluate({
      aiData,
      isDuplicateImage: dupCheck.isDuplicate,
      validSessionsTodayCount,
      submittedAt,
      config: {
        maxSessionsPerDay: config.maxSessionsPerDay,
        minDurationMinutes: config.minDurationMinutes,
        submitWindowHours: config.submitWindowHours,
        manualReviewAll: config.manualReviewAll,
      },
    });

    this.logger.log(
      `[Task:RuleEngine] Done (${Date.now() - pipelineStart}ms) status=${evaluation.status} rule=${evaluation.ruleTriggered} dur=${Math.round(aiData.duration_minutes)}m views=${Math.round(aiData.views_count)} inter=${Math.round(aiData.interactions_count)}`,
    );

    return {
      submittedAt,
      config,
      summaryPhash,
      dupCheck,
      inLiveUrl: inLiveUploaded.url,
      summaryUrl: summaryUploaded.url,
      aiData,
      validSessionsTodayCount,
      evaluation,
    };
  }

  private assignSlotsMap(
    sessions: SubmissionDto[],
    maxPerDay: number,
  ): Map<number, SubmissionDto> {
    const map = new Map<number, SubmissionDto>();
    const unassigned: SubmissionDto[] = [];

    for (const s of sessions) {
      if (
        typeof s.sessionSlot === 'number' &&
        s.sessionSlot >= 1 &&
        s.sessionSlot <= maxPerDay &&
        !map.has(s.sessionSlot)
      ) {
        map.set(s.sessionSlot, s);
      } else {
        unassigned.push(s);
      }
    }

    for (const s of unassigned) {
      for (let slot = 1; slot <= maxPerDay; slot++) {
        if (!map.has(slot)) {
          map.set(slot, s);
          break;
        }
      }
    }

    return map;
  }

  async getMySubmissions(
    userId: string,
    statusFilter?: SubmissionStatus,
  ): Promise<MySubmissionsResponse> {
    const config = await this.configService.getOrCreateDefault();
    const vnRange = getVietnamDayRange(new Date());

    const [items, todayCount, todaySessionsRaw] = await Promise.all([
      this.submissionRepo.findByUser(userId, statusFilter),
      this.submissionRepo.countUserValidSessionsInRange(
        userId,
        vnRange.startUtc,
        vnRange.endUtc,
      ),
      this.submissionRepo.findUserActiveSessionsInRange(
        userId,
        vnRange.startUtc,
        vnRange.endUtc,
      ),
    ]);

    const slotMap = this.assignSlotsMap(
      todaySessionsRaw,
      config.maxSessionsPerDay,
    );
    const todaySessions: SubmissionDto[] = [];
    for (let slot = 1; slot <= config.maxSessionsPerDay; slot++) {
      const entry = slotMap.get(slot);
      if (entry) {
        todaySessions.push({ ...entry, sessionSlot: slot });
      }
    }

    const totalStepsPerDay = config.maxSessionsPerDay * 2;
    const completedStepsToday = Math.min(
      totalStepsPerDay,
      todaySessions.reduce(
        (sum, s) => sum + (s.status === SubmissionStatus.LINK_SUBMITTED ? 1 : 2),
        0,
      ),
    );

    return {
      items,
      todaySessions,
      todayCount,
      maxPerDay: config.maxSessionsPerDay,
      completedStepsToday,
      totalStepsPerDay,
      projectKeywords: config.projectKeywords,
      manualReviewAll: config.manualReviewAll,
    };
  }

  private assertContestWindowOpen(
    config: {
      enforceContestWindow?: boolean;
      contestStartAt?: Date | null;
      contestEndAt?: Date | null;
      contestName?: string;
    },
    now: Date,
  ): void {
    if (!config.enforceContestWindow) return;
    if (config.contestStartAt && now < config.contestStartAt) {
      throw new BadRequestException(
        `${config.contestName || 'Cuộc thi'} chưa bắt đầu nhận bài nộp. Vui lòng quay lại khi đến giờ mở cổng.`,
      );
    }
    if (config.contestEndAt && now > config.contestEndAt) {
      throw new BadRequestException(
        `${config.contestName || 'Cuộc thi'} đã hết thời gian nhận bài nộp. Cảm ơn bạn đã tham gia!`,
      );
    }
  }

  private validateImageFile(
    file: UploadedMulterFile | undefined,
    label: string,
  ): void {
    if (!file) {
      throw new BadRequestException(`Vui lòng tải lên ${label}`);
    }
    if (
      !(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(file.mimetype)
    ) {
      throw new BadRequestException(
        `${label} chỉ chấp nhận định dạng JPG, PNG hoặc WebP`,
      );
    }
    if (file.size > MAX_UPLOAD_FILE_SIZE_BYTES) {
      throw new BadRequestException(`${label} vượt quá giới hạn 5MB`);
    }
  }

  /**
   * Serializes concurrent submissions from the same user to prevent TOCTOU race
   * conditions bypassing the daily session quota limit.
   */
  private async withUserLock<T>(
    userId: string,
    task: () => Promise<T>,
  ): Promise<T> {
    const previous = this.userSubmissionLocks.get(userId) ?? Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const tail = previous.then(() => gate);
    this.userSubmissionLocks.set(userId, tail);

    await previous;
    try {
      return await task();
    } finally {
      release();
      if (this.userSubmissionLocks.get(userId) === tail) {
        this.userSubmissionLocks.delete(userId);
      }
    }
  }

  /**
   * Bounds concurrent heavy Sharp + ImageKit + Gemini Vision pipelines so
   * simultaneous proof uploads queue gracefully without spiking CPU/RAM or
   * triggering Gemini RPM 429 limits.
   */
  private async withProofPipelineSlot<T>(task: () => Promise<T>): Promise<T> {
    while (this.activeProofPipelines >= this.maxConcurrentProofPipelines) {
      const waitStart = Date.now();
      await new Promise<void>((resolve) => {
        this.proofPipelineWaiters.push(resolve);
      });
      this.logger.log(
        `[Task:ProofQueue] Resumed after waiting ${Date.now() - waitStart}ms (active=${this.activeProofPipelines}/${this.maxConcurrentProofPipelines})`,
      );
    }

    this.activeProofPipelines += 1;
    try {
      return await task();
    } finally {
      this.activeProofPipelines = Math.max(0, this.activeProofPipelines - 1);
      const next = this.proofPipelineWaiters.shift();
      if (next) next();
    }
  }
}
