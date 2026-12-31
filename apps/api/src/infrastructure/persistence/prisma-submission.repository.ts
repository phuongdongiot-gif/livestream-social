import { Injectable } from '@nestjs/common';
import {
  Platform as PrismaPlatform,
  Prisma,
  SubmissionStatus as PrismaSubmissionStatus,
} from '@prisma/client';
import { Platform, SubmissionDto, SubmissionStatus } from 'shared';
import {
  CompleteSubmissionProofWithAuditInput,
  CreateLiveLinkWithAuditInput,
  CreateSubmissionWithAuditInput,
  LeaderboardAggregationRow,
  OverviewAggregationData,
  ReviewSubmissionWithAuditInput,
  SubmissionFilterCriteria,
  SubmissionRepositoryPort,
  UpdateAiAnalysisWithAuditInput,
  UpdateLiveLinkInput,
} from '../../domain/ports/submission-repository.port';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PrismaSubmissionRepository implements SubmissionRepositoryPort {
  constructor(private readonly prisma: PrismaService) {}

  async findAllSummaryPhashes(excludeSubmissionId?: string): Promise<string[]> {
    const where: Prisma.LiveSubmissionWhereInput = {
      summaryImagePhash: { not: null },
    };
    if (excludeSubmissionId) {
      where.id = { not: excludeSubmissionId };
    }
    const rows = await this.prisma.liveSubmission.findMany({
      where,
      select: { summaryImagePhash: true },
    });
    return rows
      .map((r) => r.summaryImagePhash)
      .filter((h): h is string => typeof h === 'string' && h.length > 0);
  }

  async countUserValidSessionsInRange(
    userId: string,
    startUtc: Date,
    endUtc: Date,
  ): Promise<number> {
    return this.prisma.liveSubmission.count({
      where: {
        userId,
        status: {
          in: [
            PrismaSubmissionStatus.APPROVED,
            PrismaSubmissionStatus.NEEDS_REVIEW,
          ],
        },
        submittedAt: {
          gte: startUtc,
          lte: endUtc,
        },
      },
    });
  }

  async countUserTotalProofAttemptsInRange(
    userId: string,
    startUtc: Date,
    endUtc: Date,
  ): Promise<number> {
    return this.prisma.liveSubmission.count({
      where: {
        userId,
        status: {
          not: PrismaSubmissionStatus.LINK_SUBMITTED,
        },
        submittedAt: {
          gte: startUtc,
          lte: endUtc,
        },
      },
    });
  }

  async findUserActiveSessionsInRange(
    userId: string,
    startUtc: Date,
    endUtc: Date,
  ): Promise<SubmissionDto[]> {
    const rows = await this.prisma.liveSubmission.findMany({
      where: {
        userId,
        status: {
          in: [
            PrismaSubmissionStatus.LINK_SUBMITTED,
            PrismaSubmissionStatus.APPROVED,
            PrismaSubmissionStatus.NEEDS_REVIEW,
          ],
        },
        submittedAt: {
          gte: startUtc,
          lte: endUtc,
        },
      },
      orderBy: [{ sessionSlot: 'asc' }, { submittedAt: 'asc' }],
      include: {
        user: {
          select: { id: true, fullName: true, phone: true, employeeCode: true },
        },
        reviewedBy: { select: { id: true, fullName: true } },
      },
    });
    return rows.map((r) => this.mapSubmission(r));
  }

  async createLiveLinkWithAudit(
    input: CreateLiveLinkWithAuditInput,
  ): Promise<SubmissionDto> {
    const created = await this.prisma.$transaction(async (tx) => {
      const submission = await tx.liveSubmission.create({
        data: {
          userId: input.userId,
          platform: input.platform as unknown as PrismaPlatform,
          channelUrl: input.channelUrl,
          sessionSlot: input.sessionSlot,
          linkSubmittedAt: input.linkSubmittedAt,
          submittedAt: input.submittedAt,
          status: PrismaSubmissionStatus.LINK_SUBMITTED,
        },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              phone: true,
              employeeCode: true,
            },
          },
          reviewedBy: { select: { id: true, fullName: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          submissionId: submission.id,
          actorId: input.userId,
          action: 'LINK_REGISTERED',
          oldStatus: PrismaSubmissionStatus.LINK_SUBMITTED,
          newStatus: PrismaSubmissionStatus.LINK_SUBMITTED,
          changes: {
            sessionSlot: input.sessionSlot,
            platform: input.platform,
            channelUrl: input.channelUrl,
          } as Prisma.InputJsonValue,
          note: `Đã nộp Bước 1 (Link LIVE Phiên ${input.sessionSlot})`,
        },
      });

      return submission;
    });

    return this.mapSubmission(created);
  }

  async updateLiveLinkWithAudit(
    input: UpdateLiveLinkInput,
  ): Promise<SubmissionDto> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const submission = await tx.liveSubmission.update({
        where: { id: input.submissionId },
        data: {
          platform: input.platform as unknown as PrismaPlatform,
          channelUrl: input.channelUrl,
          linkSubmittedAt: new Date(),
        },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              phone: true,
              employeeCode: true,
            },
          },
          reviewedBy: { select: { id: true, fullName: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          submissionId: submission.id,
          actorId: input.userId,
          action: 'LINK_UPDATED',
          oldStatus: PrismaSubmissionStatus.LINK_SUBMITTED,
          newStatus: PrismaSubmissionStatus.LINK_SUBMITTED,
          changes: {
            platform: input.platform,
            channelUrl: input.channelUrl,
          } as Prisma.InputJsonValue,
          note: 'Cập nhật lại link LIVE trước khi nộp minh chứng',
        },
      });

      return submission;
    });

    return this.mapSubmission(updated);
  }

  async completeProofWithAudit(
    input: CompleteSubmissionProofWithAuditInput,
  ): Promise<SubmissionDto> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const submission = await tx.liveSubmission.update({
        where: { id: input.submissionId },
        data: {
          platform: input.platform as unknown as PrismaPlatform,
          channelUrl: input.channelUrl,
          inLiveImageUrl: input.inLiveImageUrl,
          summaryImageUrl: input.summaryImageUrl,
          summaryImagePhash: input.summaryImagePhash,
          aiExtractedData: input.aiExtractedData as unknown as Prisma.InputJsonValue,
          aiConfidence: input.aiConfidence,
          tamperingScore: input.tamperingScore,
          hasProjectBranding: input.hasProjectBranding,
          durationMinutes: input.durationMinutes,
          viewsCount: input.viewsCount,
          interactionsCount: input.interactionsCount,
          liveEndedAt: input.liveEndedAt,
          proofSubmittedAt: input.proofSubmittedAt,
          status: input.status as unknown as PrismaSubmissionStatus,
          rejectionReason: input.rejectionReason,
        },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              phone: true,
              employeeCode: true,
            },
          },
          reviewedBy: { select: { id: true, fullName: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          submissionId: submission.id,
          actorId: input.userId,
          action: input.auditAction,
          oldStatus: PrismaSubmissionStatus.LINK_SUBMITTED,
          newStatus: input.status as unknown as PrismaSubmissionStatus,
          changes: input.auditChanges as Prisma.InputJsonValue,
          note: input.auditNote,
        },
      });

      return submission;
    });

    return this.mapSubmission(updated);
  }

  async createWithAudit(
    input: CreateSubmissionWithAuditInput,
  ): Promise<SubmissionDto> {
    const created = await this.prisma.$transaction(async (tx) => {
      const submission = await tx.liveSubmission.create({
        data: {
          userId: input.userId,
          platform: input.platform as unknown as PrismaPlatform,
          channelUrl: input.channelUrl,
          sessionSlot: input.sessionSlot ?? null,
          linkSubmittedAt: input.linkSubmittedAt ?? input.submittedAt,
          proofSubmittedAt: input.proofSubmittedAt ?? input.submittedAt,
          inLiveImageUrl: input.inLiveImageUrl,
          summaryImageUrl: input.summaryImageUrl,
          summaryImagePhash: input.summaryImagePhash,
          aiExtractedData: input.aiExtractedData as unknown as Prisma.InputJsonValue,
          aiConfidence: input.aiConfidence,
          tamperingScore: input.tamperingScore,
          hasProjectBranding: input.hasProjectBranding,
          durationMinutes: input.durationMinutes,
          viewsCount: input.viewsCount,
          interactionsCount: input.interactionsCount,
          liveEndedAt: input.liveEndedAt,
          submittedAt: input.submittedAt,
          status: input.status as unknown as PrismaSubmissionStatus,
          rejectionReason: input.rejectionReason,
        },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              phone: true,
              employeeCode: true,
            },
          },
          reviewedBy: { select: { id: true, fullName: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          submissionId: submission.id,
          actorId: input.userId,
          action: input.auditAction,
          oldStatus: PrismaSubmissionStatus.PENDING_AI,
          newStatus: input.status as unknown as PrismaSubmissionStatus,
          changes: input.auditChanges as Prisma.InputJsonValue,
          note: input.auditNote,
        },
      });

      return submission;
    });

    return this.mapSubmission(created);
  }

  async findByUser(
    userId: string,
    status?: SubmissionStatus,
  ): Promise<SubmissionDto[]> {
    const where: Prisma.LiveSubmissionWhereInput = { userId };
    if (status) {
      where.status = status as unknown as PrismaSubmissionStatus;
    }

    const items = await this.prisma.liveSubmission.findMany({
      where,
      orderBy: { submittedAt: 'desc' },
      include: {
        user: {
          select: { id: true, fullName: true, phone: true, employeeCode: true },
        },
        reviewedBy: { select: { id: true, fullName: true } },
      },
    });

    return items.map((item) => this.mapSubmission(item));
  }

  async findApprovedForLeaderboard(
    startUtc?: Date,
    endUtc?: Date,
    platform?: Platform,
  ): Promise<LeaderboardAggregationRow[]> {
    const where: Prisma.LiveSubmissionWhereInput = {
      status: PrismaSubmissionStatus.APPROVED,
    };

    if (platform) {
      where.platform = platform as unknown as PrismaPlatform;
    }

    if (startUtc || endUtc) {
      where.submittedAt = {};
      if (startUtc) where.submittedAt.gte = startUtc;
      if (endUtc) where.submittedAt.lte = endUtc;
    }

    const rows = await this.prisma.liveSubmission.findMany({
      where,
      select: {
        userId: true,
        durationMinutes: true,
        viewsCount: true,
        interactionsCount: true,
        user: {
          select: {
            fullName: true,
            employeeCode: true,
          },
        },
      },
    });

    return rows.map((row) => ({
      userId: row.userId,
      fullName: row.user.fullName,
      employeeCode: row.user.employeeCode,
      durationMinutes: row.durationMinutes,
      viewsCount: row.viewsCount,
      interactionsCount: row.interactionsCount,
    }));
  }

  async getOverviewStats(oldestStartUtc: Date): Promise<OverviewAggregationData> {
    const [
      totalSubmissions,
      approvedCount,
      needsReviewCount,
      rejectedCount,
      approvedViewsAgg,
      recentRows,
    ] = await Promise.all([
      this.prisma.liveSubmission.count(),
      this.prisma.liveSubmission.count({
        where: { status: PrismaSubmissionStatus.APPROVED },
      }),
      this.prisma.liveSubmission.count({
        where: { status: PrismaSubmissionStatus.NEEDS_REVIEW },
      }),
      this.prisma.liveSubmission.count({
        where: { status: PrismaSubmissionStatus.REJECTED },
      }),
      this.prisma.liveSubmission.aggregate({
        where: { status: PrismaSubmissionStatus.APPROVED },
        _sum: { viewsCount: true },
      }),
      this.prisma.liveSubmission.findMany({
        where: { submittedAt: { gte: oldestStartUtc } },
        select: { submittedAt: true, status: true },
      }),
    ]);

    return {
      totalSubmissions,
      approvedCount,
      needsReviewCount,
      rejectedCount,
      approvedViewsSum: approvedViewsAgg._sum.viewsCount ?? 0,
      recentRows: recentRows.map((r) => ({
        submittedAt: r.submittedAt,
        status: r.status as unknown as SubmissionStatus,
      })),
    };
  }

  async findPaginated(
    filter: SubmissionFilterCriteria,
    page: number,
    pageSize: number,
  ): Promise<{ total: number; items: SubmissionDto[] }> {
    const where = this.buildWhereClause(filter);
    const [total, records] = await Promise.all([
      this.prisma.liveSubmission.count({ where }),
      this.prisma.liveSubmission.findMany({
        where,
        orderBy: { submittedAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          user: {
            select: { id: true, fullName: true, phone: true, employeeCode: true },
          },
          reviewedBy: { select: { id: true, fullName: true } },
          auditLogs: {
            orderBy: { createdAt: 'desc' },
            include: { actor: { select: { fullName: true } } },
          },
        },
      }),
    ]);

    return {
      total,
      items: records.map((r) => this.mapSubmission(r)),
    };
  }

  async findAllMatching(
    filter: SubmissionFilterCriteria,
  ): Promise<SubmissionDto[]> {
    const where = this.buildWhereClause(filter);
    const records = await this.prisma.liveSubmission.findMany({
      where,
      orderBy: { submittedAt: 'desc' },
      include: {
        user: {
          select: { id: true, fullName: true, phone: true, employeeCode: true },
        },
        reviewedBy: { select: { id: true, fullName: true } },
      },
    });

    return records.map((r) => this.mapSubmission(r));
  }

  async findByIdWithAudit(id: string): Promise<SubmissionDto | null> {
    const record = await this.prisma.liveSubmission.findUnique({
      where: { id },
      include: {
        user: {
          select: { id: true, fullName: true, phone: true, employeeCode: true },
        },
        reviewedBy: { select: { id: true, fullName: true } },
        auditLogs: {
          orderBy: { createdAt: 'desc' },
          include: { actor: { select: { fullName: true } } },
        },
      },
    });

    return record ? this.mapSubmission(record) : null;
  }

  async reviewWithAudit(
    input: ReviewSubmissionWithAuditInput,
  ): Promise<SubmissionDto> {
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.liveSubmission.update({
        where: { id: input.submissionId },
        data: {
          durationMinutes: input.durationMinutes,
          viewsCount: input.viewsCount,
          interactionsCount: input.interactionsCount,
          status: input.newStatus as unknown as PrismaSubmissionStatus,
          rejectionReason: input.rejectionReason,
          reviewedById: input.adminId,
          reviewedAt: new Date(),
        },
      });

      await tx.auditLog.create({
        data: {
          submissionId: input.submissionId,
          actorId: input.adminId,
          action:
            input.newStatus === SubmissionStatus.APPROVED
              ? 'ADMIN_APPROVED'
              : 'ADMIN_REJECTED',
          oldStatus: input.oldStatus as unknown as PrismaSubmissionStatus,
          newStatus: input.newStatus as unknown as PrismaSubmissionStatus,
          changes: input.changes as Prisma.InputJsonValue,
          note: input.note,
        },
      });

      return tx.liveSubmission.findUniqueOrThrow({
        where: { id: input.submissionId },
        include: {
          user: {
            select: { id: true, fullName: true, phone: true, employeeCode: true },
          },
          reviewedBy: { select: { id: true, fullName: true } },
          auditLogs: {
            orderBy: { createdAt: 'desc' },
            include: { actor: { select: { fullName: true } } },
          },
        },
      });
    });

    return this.mapSubmission(updated);
  }

  async updateAiAnalysisWithAudit(
    input: UpdateAiAnalysisWithAuditInput,
  ): Promise<SubmissionDto> {
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.liveSubmission.update({
        where: { id: input.submissionId },
        data: {
          aiExtractedData: input.aiExtractedData as unknown as Prisma.InputJsonValue,
          aiConfidence: input.aiConfidence,
          tamperingScore: input.tamperingScore,
          hasProjectBranding: input.hasProjectBranding,
          durationMinutes: input.durationMinutes,
          viewsCount: input.viewsCount,
          interactionsCount: input.interactionsCount,
          liveEndedAt: input.liveEndedAt,
        },
      });

      await tx.auditLog.create({
        data: {
          submissionId: input.submissionId,
          actorId: input.adminId,
          action: 'ADMIN_AI_ANALYZED',
          oldStatus: input.currentStatus as unknown as PrismaSubmissionStatus,
          newStatus: input.currentStatus as unknown as PrismaSubmissionStatus,
          changes: {
            durationMinutes: input.durationMinutes,
            viewsCount: input.viewsCount,
            interactionsCount: input.interactionsCount,
            hasProjectBranding: input.hasProjectBranding,
            aiConfidence: input.aiConfidence,
          } as Prisma.InputJsonValue,
          note: input.note,
        },
      });

      return tx.liveSubmission.findUniqueOrThrow({
        where: { id: input.submissionId },
        include: {
          user: {
            select: { id: true, fullName: true, phone: true, employeeCode: true },
          },
          reviewedBy: { select: { id: true, fullName: true } },
          auditLogs: {
            orderBy: { createdAt: 'desc' },
            include: { actor: { select: { fullName: true } } },
          },
        },
      });
    });

    return this.mapSubmission(updated);
  }

  private buildWhereClause(
    filter: SubmissionFilterCriteria,
  ): Prisma.LiveSubmissionWhereInput {
    const where: Prisma.LiveSubmissionWhereInput = {};
    if (filter.status) {
      where.status = filter.status as unknown as PrismaSubmissionStatus;
    }
    if (filter.platform) {
      where.platform = filter.platform as unknown as PrismaPlatform;
    }
    if (filter.submittedFromUtc || filter.submittedToUtc) {
      where.submittedAt = {};
      if (filter.submittedFromUtc) where.submittedAt.gte = filter.submittedFromUtc;
      if (filter.submittedToUtc) where.submittedAt.lte = filter.submittedToUtc;
    }
    if (filter.search && filter.search.trim()) {
      const q = filter.search.trim();
      where.OR = [
        { channelUrl: { contains: q, mode: 'insensitive' } },
        { user: { fullName: { contains: q, mode: 'insensitive' } } },
        { user: { phone: { contains: q, mode: 'insensitive' } } },
        { user: { employeeCode: { contains: q, mode: 'insensitive' } } },
      ];
    }
    return where;
  }

  async findManyByIds(
    ids: string[],
  ): Promise<
    Array<{
      id: string;
      inLiveImageUrl: string | null;
      summaryImageUrl: string | null;
    }>
  > {
    if (ids.length === 0) return [];
    return this.prisma.liveSubmission.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        inLiveImageUrl: true,
        summaryImageUrl: true,
      },
    });
  }

  async deleteManyByIds(ids: string[]): Promise<number> {
    if (ids.length === 0) return 0;
    const result = await this.prisma.liveSubmission.deleteMany({
      where: { id: { in: ids } },
    });
    return result.count;
  }

  private mapSubmission(record: {
    id: string;
    userId: string;
    user?: {
      id: string;
      fullName: string;
      phone: string;
      employeeCode: string | null;
    };
    platform: PrismaPlatform;
    channelUrl: string;
    sessionSlot: number | null;
    linkSubmittedAt: Date | null;
    proofSubmittedAt: Date | null;
    inLiveImageUrl: string | null;
    summaryImageUrl: string | null;
    summaryImagePhash: string | null;
    aiExtractedData: Prisma.JsonValue;
    aiConfidence: number;
    tamperingScore: number;
    hasProjectBranding: boolean;
    durationMinutes: number;
    viewsCount: number;
    interactionsCount: number;
    liveEndedAt: Date | null;
    submittedAt: Date;
    status: PrismaSubmissionStatus;
    rejectionReason: string | null;
    reviewedById: string | null;
    reviewedBy?: { id: string; fullName: string } | null;
    reviewedAt: Date | null;
    auditLogs?: Array<{
      id: string;
      submissionId: string;
      actorId: string;
      actor: { fullName: string };
      action: string;
      oldStatus: PrismaSubmissionStatus;
      newStatus: PrismaSubmissionStatus;
      changes: Prisma.JsonValue;
      note: string | null;
      createdAt: Date;
    }>;
  }): SubmissionDto {
    return {
      id: record.id,
      userId: record.userId,
      user: record.user,
      platform: record.platform as unknown as Platform,
      channelUrl: record.channelUrl,
      sessionSlot: record.sessionSlot,
      linkSubmittedAt: record.linkSubmittedAt
        ? record.linkSubmittedAt.toISOString()
        : null,
      proofSubmittedAt: record.proofSubmittedAt
        ? record.proofSubmittedAt.toISOString()
        : null,
      inLiveImageUrl: record.inLiveImageUrl,
      summaryImageUrl: record.summaryImageUrl,
      summaryImagePhash: record.summaryImagePhash,
      aiExtractedData: (record.aiExtractedData ?? null) as Record<
        string,
        unknown
      > | null,
      aiConfidence: record.aiConfidence,
      tamperingScore: record.tamperingScore,
      hasProjectBranding: record.hasProjectBranding,
      durationMinutes: record.durationMinutes,
      viewsCount: record.viewsCount,
      interactionsCount: record.interactionsCount,
      liveEndedAt: record.liveEndedAt ? record.liveEndedAt.toISOString() : null,
      submittedAt: record.submittedAt.toISOString(),
      status: record.status as unknown as SubmissionStatus,
      rejectionReason: record.rejectionReason,
      reviewedById: record.reviewedById,
      reviewedBy: record.reviewedBy ?? null,
      reviewedAt: record.reviewedAt ? record.reviewedAt.toISOString() : null,
      auditLogs: record.auditLogs?.map((log) => ({
        id: log.id,
        submissionId: log.submissionId,
        actorId: log.actorId,
        actorName: log.actor.fullName,
        action: log.action,
        oldStatus: log.oldStatus as unknown as SubmissionStatus,
        newStatus: log.newStatus as unknown as SubmissionStatus,
        changes: (log.changes ?? {}) as Record<string, unknown>,
        note: log.note,
        createdAt: log.createdAt.toISOString(),
      })),
    };
  }
}
