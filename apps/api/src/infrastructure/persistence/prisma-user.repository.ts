import { Injectable } from '@nestjs/common';
import {
  Prisma,
  SubmissionStatus as PrismaSubmissionStatus,
  UserRole as PrismaUserRole,
} from '@prisma/client';
import { AdminUserListItemDto, UserRole } from 'shared';
import {
  CreateUserRepoInput,
  DomainUserRecord,
  UserRepositoryPort,
} from '../../domain/ports/user-repository.port';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PrismaUserRepository implements UserRepositoryPort {
  constructor(private readonly prisma: PrismaService) {}

  async findByPhone(phone: string): Promise<DomainUserRecord | null> {
    const user = await this.prisma.user.findUnique({ where: { phone } });
    return user ? this.toDomain(user) : null;
  }

  async findById(id: string): Promise<DomainUserRecord | null> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    return user ? this.toDomain(user) : null;
  }

  async create(input: CreateUserRepoInput): Promise<DomainUserRecord> {
    const created = await this.prisma.user.create({
      data: {
        phone: input.phone,
        fullName: input.fullName,
        employeeCode: input.employeeCode,
        role: input.role as unknown as PrismaUserRole,
        passwordHash: input.passwordHash,
      },
    });
    return this.toDomain(created);
  }

  async updatePasswordHash(
    userId: string,
    passwordHash: string,
  ): Promise<number> {
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash,
        tokenVersion: { increment: 1 },
      },
      select: { tokenVersion: true },
    });
    return updated.tokenVersion;
  }

  async listUsersWithStats(search?: string): Promise<AdminUserListItemDto[]> {
    const where: Prisma.UserWhereInput = {};
    if (search?.trim()) {
      const q = search.trim();
      where.OR = [
        { fullName: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } },
        { employeeCode: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [users, approvedGroups] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: [{ role: 'asc' }, { createdAt: 'desc' }],
        select: {
          id: true,
          phone: true,
          fullName: true,
          employeeCode: true,
          role: true,
          createdAt: true,
          _count: {
            select: { submissions: true },
          },
        },
        take: 200,
      }),
      this.prisma.liveSubmission.groupBy({
        by: ['userId'],
        where: { status: PrismaSubmissionStatus.APPROVED },
        _count: { _all: true },
      }),
    ]);

    const approvedMap = new Map<string, number>();
    for (const row of approvedGroups) {
      approvedMap.set(row.userId, row._count._all);
    }

    return users.map((u) => ({
      id: u.id,
      phone: u.phone,
      fullName: u.fullName,
      employeeCode: u.employeeCode,
      role: u.role as unknown as UserRole,
      createdAt: u.createdAt.toISOString(),
      submissionsCount: u._count.submissions,
      approvedSessionsCount: approvedMap.get(u.id) ?? 0,
    }));
  }

  private toDomain(record: {
    id: string;
    phone: string;
    fullName: string;
    employeeCode: string | null;
    role: PrismaUserRole;
    passwordHash: string;
    tokenVersion: number;
    createdAt: Date;
    updatedAt: Date;
  }): DomainUserRecord {
    return {
      ...record,
      role: record.role as unknown as UserRole,
    };
  }
}
