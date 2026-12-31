import { Injectable } from '@nestjs/common';
import {
  Platform as PrismaPlatform,
  Prisma,
  SubmissionStatus as PrismaSubmissionStatus,
} from '@prisma/client';
import {
  AdminLiveHoursReportDto,
  HourlyLiveBucketDto,
  LiveHoursPeriod,
  Platform,
  UserLiveHoursRowDto,
  WeekdayLiveBucketDto,
} from 'shared';
import {
  distributeSessionMinutesByVnHour,
  formatHourRangeLabel,
  getVietnamWeekdayIndex,
  getVietnamWeekRangeFromDateKey,
  roundHours,
  VN_WEEKDAY_LABELS,
} from '../../domain/live-hours.util';
import {
  getVietnamDateKey,
  parseVietnamDateEndUtc,
  parseVietnamDateStartUtc,
} from '../../domain/timezone.util';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

export interface LiveHoursQueryInput {
  period?: LiveHoursPeriod;
  date?: string;
  platform?: Platform;
  includePending?: boolean;
  search?: string;
}

@Injectable()
export class LiveHoursAnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getLiveHoursReport(
    query: LiveHoursQueryInput,
  ): Promise<AdminLiveHoursReportDto> {
    const period: LiveHoursPeriod =
      query.period === 'day' || query.period === 'all' ? query.period : 'week';
    const includePending = query.includePending ?? true;
    const todayKey = getVietnamDateKey(new Date());
    const anchorDate =
      query.date && /^\d{4}-\d{2}-\d{2}$/.test(query.date)
        ? query.date
        : todayKey;

    const statuses = includePending
      ? [PrismaSubmissionStatus.APPROVED, PrismaSubmissionStatus.NEEDS_REVIEW]
      : [PrismaSubmissionStatus.APPROVED];

    const where: Prisma.LiveSubmissionWhereInput = {
      status: { in: statuses },
      durationMinutes: { gt: 0 },
    };

    let rangeLabel = 'Toàn bộ cuộc thi';
    let weekDateKeys: Array<string | null> = [
      null,
      null,
      null,
      null,
      null,
      null,
      null,
    ];

    if (period === 'day') {
      const startUtc = parseVietnamDateStartUtc(anchorDate);
      const endUtc = parseVietnamDateEndUtc(anchorDate);
      where.submittedAt = { gte: startUtc, lte: endUtc };
      rangeLabel = `Ngày ${this.formatVnDateLabel(anchorDate)}`;
      const weekRange = getVietnamWeekRangeFromDateKey(anchorDate);
      weekDateKeys = weekRange.dateKeys;
    } else if (period === 'week') {
      const weekRange = getVietnamWeekRangeFromDateKey(anchorDate);
      where.submittedAt = { gte: weekRange.startUtc, lte: weekRange.endUtc };
      rangeLabel = `Tuần ${this.formatVnDateLabel(weekRange.startDateKey)} – ${this.formatVnDateLabel(weekRange.endDateKey)}`;
      weekDateKeys = weekRange.dateKeys;
    }

    if (query.platform) {
      where.platform = query.platform as unknown as PrismaPlatform;
    }

    if (query.search?.trim()) {
      const q = query.search.trim();
      where.user = {
        OR: [
          { fullName: { contains: q, mode: 'insensitive' } },
          { phone: { contains: q, mode: 'insensitive' } },
          { employeeCode: { contains: q, mode: 'insensitive' } },
        ],
      };
    }

    const rows = await this.prisma.liveSubmission.findMany({
      where,
      select: {
        userId: true,
        status: true,
        durationMinutes: true,
        viewsCount: true,
        liveEndedAt: true,
        proofSubmittedAt: true,
        submittedAt: true,
        user: {
          select: {
            fullName: true,
            phone: true,
            employeeCode: true,
          },
        },
      },
    });

    const hourlyMinutes = new Array<number>(24).fill(0);
    const hourlySessions = new Array<number>(24).fill(0);
    const weekdayMinutes = new Array<number>(7).fill(0);
    const weekdaySessions = new Array<number>(7).fill(0);

    interface UserAcc {
      userId: string;
      fullName: string;
      phone: string;
      employeeCode: string | null;
      sessionsCount: number;
      approvedSessions: number;
      pendingSessions: number;
      totalMinutes: number;
      totalViews: number;
      hourlyMinutes: number[];
      weekdayMinutes: number[];
    }

    const userMap = new Map<string, UserAcc>();
    let totalMinutesAll = 0;

    for (const row of rows) {
      const refTime = row.liveEndedAt ?? row.proofSubmittedAt ?? row.submittedAt;
      const dist = distributeSessionMinutesByVnHour(
        refTime,
        row.durationMinutes,
      );
      const weekdayIdx = getVietnamWeekdayIndex(refTime);

      totalMinutesAll += row.durationMinutes;
      weekdayMinutes[weekdayIdx] += row.durationMinutes;
      weekdaySessions[weekdayIdx] += 1;

      for (let h = 0; h < 24; h++) {
        if (dist[h] > 0) {
          hourlyMinutes[h] += dist[h];
          hourlySessions[h] += 1;
        }
      }

      let acc = userMap.get(row.userId);
      if (!acc) {
        acc = {
          userId: row.userId,
          fullName: row.user.fullName,
          phone: row.user.phone,
          employeeCode: row.user.employeeCode,
          sessionsCount: 0,
          approvedSessions: 0,
          pendingSessions: 0,
          totalMinutes: 0,
          totalViews: 0,
          hourlyMinutes: new Array<number>(24).fill(0),
          weekdayMinutes: new Array<number>(7).fill(0),
        };
        userMap.set(row.userId, acc);
      }

      acc.sessionsCount += 1;
      if (row.status === PrismaSubmissionStatus.APPROVED) {
        acc.approvedSessions += 1;
      } else {
        acc.pendingSessions += 1;
      }
      acc.totalMinutes += row.durationMinutes;
      acc.totalViews += row.viewsCount;
      acc.weekdayMinutes[weekdayIdx] += row.durationMinutes;
      for (let h = 0; h < 24; h++) {
        acc.hourlyMinutes[h] += dist[h];
      }
    }

    const hourlyBreakdown: HourlyLiveBucketDto[] = hourlyMinutes.map(
      (mins, hour) => ({
        hour,
        label: `${String(hour).padStart(2, '0')}h`,
        minutes: Math.round(mins),
        hours: roundHours(mins),
        sessions: hourlySessions[hour],
      }),
    );

    const weeklyBreakdown: WeekdayLiveBucketDto[] = weekdayMinutes.map(
      (mins, dayIndex) => ({
        dayIndex,
        label: VN_WEEKDAY_LABELS[dayIndex],
        dateKey: weekDateKeys[dayIndex],
        minutes: Math.round(mins),
        hours: roundHours(mins),
        sessions: weekdaySessions[dayIndex],
      }),
    );

    const users: UserLiveHoursRowDto[] = Array.from(userMap.values())
      .sort((a, b) => b.totalMinutes - a.totalMinutes)
      .map((u) => {
        const sumSlice = (start: number, end: number) =>
          u.hourlyMinutes.slice(start, end).reduce((s, m) => s + m, 0);

        let userPeakHour: number | null = null;
        let maxHourMins = 0;
        for (let h = 0; h < 24; h++) {
          if (u.hourlyMinutes[h] > maxHourMins) {
            maxHourMins = u.hourlyMinutes[h];
            userPeakHour = h;
          }
        }

        return {
          userId: u.userId,
          fullName: u.fullName,
          phone: u.phone,
          employeeCode: u.employeeCode,
          sessionsCount: u.sessionsCount,
          approvedSessions: u.approvedSessions,
          pendingSessions: u.pendingSessions,
          totalMinutes: u.totalMinutes,
          totalHours: roundHours(u.totalMinutes),
          avgMinutesPerSession: Math.round(
            u.totalMinutes / Math.max(1, u.sessionsCount),
          ),
          totalViews: u.totalViews,
          nightHours: roundHours(sumSlice(0, 6)),
          morningHours: roundHours(sumSlice(6, 12)),
          afternoonHours: roundHours(sumSlice(12, 18)),
          eveningHours: roundHours(sumSlice(18, 24)),
          byWeekdayHours: u.weekdayMinutes.map((m) => roundHours(m)),
          peakHour: userPeakHour,
          peakHourLabel: formatHourRangeLabel(userPeakHour),
        };
      });

    let globalPeakHour: number | null = null;
    let maxGlobalHourMins = 0;
    for (let h = 0; h < 24; h++) {
      if (hourlyMinutes[h] > maxGlobalHourMins) {
        maxGlobalHourMins = hourlyMinutes[h];
        globalPeakHour = h;
      }
    }

    let peakWeekdayIdx = -1;
    let maxWeekdayMins = 0;
    for (let d = 0; d < 7; d++) {
      if (weekdayMinutes[d] > maxWeekdayMins) {
        maxWeekdayMins = weekdayMinutes[d];
        peakWeekdayIdx = d;
      }
    }

    return {
      period,
      anchorDate,
      rangeLabel,
      includePending,
      summary: {
        totalMinutes: totalMinutesAll,
        totalHours: roundHours(totalMinutesAll),
        totalSessions: rows.length,
        activeContestants: users.length,
        avgHoursPerUser:
          users.length > 0 ? roundHours(totalMinutesAll / users.length) : 0,
        peakHour: globalPeakHour,
        peakHourLabel: formatHourRangeLabel(globalPeakHour),
        peakWeekdayLabel:
          peakWeekdayIdx >= 0 ? VN_WEEKDAY_LABELS[peakWeekdayIdx] : '—',
      },
      hourlyBreakdown,
      weeklyBreakdown,
      users,
    };
  }

  private formatVnDateLabel(dateKey: string): string {
    const [y, m, d] = dateKey.split('-');
    return d && m && y ? `${d}/${m}/${y}` : dateKey;
  }
}
