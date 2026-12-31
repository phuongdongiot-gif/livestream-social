import {
  AdminLiveHoursReportDto,
  CONTEST_UTC_OFFSET_MS,
  HourlyLiveBucketDto,
  LiveHoursPeriod,
  Platform,
  SubmissionStatus,
  UserLiveHoursRowDto,
  WeekdayLiveBucketDto,
} from 'shared';
import { getDbPool } from './db';
import {
  getVietnamDateKey,
  getVietnamWeekStartUtc,
  parseVietnamDateEndUtc,
  parseVietnamDateStartUtc,
} from './timezone';

const VN_WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

function roundHours(minutes: number): number {
  return Number((minutes / 60).toFixed(2));
}

function formatHourRangeLabel(hour: number | null): string {
  if (hour === null || hour < 0 || hour > 23) return '—';
  return `${String(hour).padStart(2, '0')}:00–${String((hour + 1) % 24).padStart(2, '0')}:00`;
}

function getVnWeekdayIndex(dateUtc: Date): number {
  const shifted = new Date(dateUtc.getTime() + CONTEST_UTC_OFFSET_MS);
  const d = shifted.getUTCDay();
  return d === 0 ? 6 : d - 1;
}

function distributeMinutesByHour(endTimeUtc: Date, durationMinutes: number): number[] {
  const arr = new Array<number>(24).fill(0);
  if (durationMinutes <= 0 || Number.isNaN(endTimeUtc.getTime())) return arr;
  const safeDuration = Math.min(1440, Math.round(durationMinutes));
  const endVnMs = endTimeUtc.getTime() + CONTEST_UTC_OFFSET_MS;
  let cursorMs = endVnMs - safeDuration * 60_000;
  const hourMs = 60 * 60 * 1000;
  while (cursorMs < endVnMs) {
    const nextBoundary = Math.floor(cursorMs / hourMs + 1) * hourMs;
    const sliceEnd = Math.min(endVnMs, nextBoundary);
    const h = new Date(cursorMs).getUTCHours();
    arr[h] += (sliceEnd - cursorMs) / 60_000;
    cursorMs = sliceEnd;
  }
  return arr;
}

export async function getLiveHoursAnalyticsReport(params: {
  period?: LiveHoursPeriod;
  date?: string;
  platform?: Platform;
  includePending?: boolean;
  search?: string;
}): Promise<AdminLiveHoursReportDto> {
  const period: LiveHoursPeriod =
    params.period === 'day' || params.period === 'week' || params.period === 'all'
      ? params.period
      : 'week';
  const includePending = params.includePending !== false;
  const anchorDate =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : getVietnamDateKey(new Date());

  let startUtc: Date | null = null;
  let endUtc: Date | null = null;
  let rangeLabel = 'Toàn bộ cuộc thi';
  let weekDateKeys: Array<string | null> = new Array(7).fill(null);

  if (period === 'day') {
    startUtc = parseVietnamDateStartUtc(anchorDate);
    endUtc = parseVietnamDateEndUtc(anchorDate);
    rangeLabel = `Ngày ${anchorDate.split('-').reverse().join('/')}`;
  } else if (period === 'week') {
    const anchorStart = parseVietnamDateStartUtc(anchorDate);
    const weekStart = getVietnamWeekStartUtc(anchorStart);
    const dayMs = 24 * 60 * 60 * 1000;
    const keys: string[] = [];
    for (let i = 0; i < 7; i++) {
      keys.push(getVietnamDateKey(new Date(weekStart.getTime() + i * dayMs + 3600_000)));
    }
    startUtc = weekStart;
    endUtc = parseVietnamDateEndUtc(keys[6]);
    weekDateKeys = keys;
    rangeLabel = `Tuần ${keys[0].split('-').reverse().join('/')} – ${keys[6].split('-').reverse().join('/')}`;
  }

  const statuses = includePending
    ? [SubmissionStatus.APPROVED, SubmissionStatus.NEEDS_REVIEW]
    : [SubmissionStatus.APPROVED];

  const where: string[] = [`s.status = ANY($1::"SubmissionStatus"[])`];
  const values: unknown[] = [statuses];

  if (startUtc && endUtc) {
    values.push(startUtc, endUtc);
    where.push(
      `COALESCE(s."liveEndedAt", s."submittedAt") >= $${values.length - 1} AND COALESCE(s."liveEndedAt", s."submittedAt") <= $${values.length}`,
    );
  }
  if (params.platform === Platform.TIKTOK || params.platform === Platform.FACEBOOK) {
    values.push(params.platform);
    where.push(`s.platform = $${values.length}::"Platform"`);
  }
  if (params.search?.trim()) {
    values.push(`%${params.search.trim()}%`);
    const p = `$${values.length}`;
    where.push(`(u."fullName" ILIKE ${p} OR u.phone ILIKE ${p} OR u."employeeCode" ILIKE ${p})`);
  }

  const pool = getDbPool();
  const res = await pool.query(
    `
    SELECT
      s."userId", s."durationMinutes", s."viewsCount", s.status,
      COALESCE(s."liveEndedAt", s."submittedAt") AS "anchorTime",
      u."fullName", u.phone, u."employeeCode"
    FROM "LiveSubmission" s
    INNER JOIN "User" u ON u.id = s."userId"
    WHERE ${where.join(' AND ')}
    `,
    values,
  );

  const hourlyMinutes = new Array<number>(24).fill(0);
  const hourlySessions = new Array<number>(24).fill(0);
  const weekdayMinutes = new Array<number>(7).fill(0);
  const weekdaySessions = new Array<number>(7).fill(0);

  const userMap = new Map<
    string,
    {
      userId: string;
      fullName: string;
      phone: string;
      employeeCode: string | null;
      sessionsCount: number;
      approvedSessions: number;
      pendingSessions: number;
      totalMinutes: number;
      totalViews: number;
      hourMinutes: number[];
      weekdayMinutes: number[];
    }
  >();

  let totalMinutes = 0;

  for (const row of res.rows) {
    const mins = Number(row.durationMinutes ?? 0);
    const views = Number(row.viewsCount ?? 0);
    const anchorTime = new Date(row.anchorTime);
    const wdIdx = getVnWeekdayIndex(anchorTime);
    const dist = distributeMinutesByHour(anchorTime, mins);

    totalMinutes += mins;
    weekdayMinutes[wdIdx] += mins;
    weekdaySessions[wdIdx] += 1;

    for (let h = 0; h < 24; h++) {
      if (dist[h] > 0) {
        hourlyMinutes[h] += dist[h];
        hourlySessions[h] += 1;
      }
    }

    let u = userMap.get(row.userId);
    if (!u) {
      u = {
        userId: row.userId,
        fullName: row.fullName,
        phone: row.phone,
        employeeCode: row.employeeCode ?? null,
        sessionsCount: 0,
        approvedSessions: 0,
        pendingSessions: 0,
        totalMinutes: 0,
        totalViews: 0,
        hourMinutes: new Array<number>(24).fill(0),
        weekdayMinutes: new Array<number>(7).fill(0),
      };
      userMap.set(row.userId, u);
    }

    u.sessionsCount += 1;
    if (row.status === SubmissionStatus.APPROVED) u.approvedSessions += 1;
    else u.pendingSessions += 1;
    u.totalMinutes += mins;
    u.totalViews += views;
    u.weekdayMinutes[wdIdx] += mins;
    for (let h = 0; h < 24; h++) u.hourMinutes[h] += dist[h];
  }

  const hourlyBreakdown: HourlyLiveBucketDto[] = hourlyMinutes.map((m, h) => ({
    hour: h,
    label: `${String(h).padStart(2, '0')}h`,
    minutes: Math.round(m),
    hours: roundHours(m),
    sessions: hourlySessions[h],
  }));

  const weeklyBreakdown: WeekdayLiveBucketDto[] = VN_WEEKDAY_LABELS.map(
    (label, idx) => ({
      dayIndex: idx,
      label,
      dateKey: weekDateKeys[idx] ?? null,
      minutes: Math.round(weekdayMinutes[idx]),
      hours: roundHours(weekdayMinutes[idx]),
      sessions: weekdaySessions[idx],
    }),
  );

  const users: UserLiveHoursRowDto[] = Array.from(userMap.values())
    .map((u) => {
      let peakHour: number | null = null;
      let peakMin = 0;
      for (let h = 0; h < 24; h++) {
        if (u.hourMinutes[h] > peakMin) {
          peakMin = u.hourMinutes[h];
          peakHour = h;
        }
      }
      const sumSlice = (a: number, b: number) =>
        u.hourMinutes.slice(a, b).reduce((s, v) => s + v, 0);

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
        avgMinutesPerSession:
          u.sessionsCount > 0 ? Math.round(u.totalMinutes / u.sessionsCount) : 0,
        totalViews: u.totalViews,
        nightHours: roundHours(sumSlice(0, 6)),
        morningHours: roundHours(sumSlice(6, 12)),
        afternoonHours: roundHours(sumSlice(12, 18)),
        eveningHours: roundHours(sumSlice(18, 24)),
        byWeekdayHours: u.weekdayMinutes.map(roundHours),
        peakHour,
        peakHourLabel: formatHourRangeLabel(peakHour),
      };
    })
    .sort((a, b) => b.totalMinutes - a.totalMinutes || b.sessionsCount - a.sessionsCount);

  let peakHour: number | null = null;
  let peakHourVal = 0;
  for (let h = 0; h < 24; h++) {
    if (hourlyMinutes[h] > peakHourVal) {
      peakHourVal = hourlyMinutes[h];
      peakHour = h;
    }
  }
  let peakWdIdx = 0;
  let peakWdVal = 0;
  for (let d = 0; d < 7; d++) {
    if (weekdayMinutes[d] > peakWdVal) {
      peakWdVal = weekdayMinutes[d];
      peakWdIdx = d;
    }
  }

  return {
    period,
    anchorDate,
    rangeLabel,
    includePending,
    summary: {
      totalMinutes,
      totalHours: roundHours(totalMinutes),
      totalSessions: res.rows.length,
      activeContestants: users.length,
      avgHoursPerUser: users.length > 0 ? roundHours(totalMinutes / users.length) : 0,
      peakHour,
      peakHourLabel: formatHourRangeLabel(peakHour),
      peakWeekdayLabel: peakWdVal > 0 ? VN_WEEKDAY_LABELS[peakWdIdx] : '—',
    },
    hourlyBreakdown,
    weeklyBreakdown,
    users,
  };
}
