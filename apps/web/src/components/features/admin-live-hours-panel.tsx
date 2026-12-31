'use client';

import {
  Award,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Search,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LiveHoursPeriod, Platform } from 'shared';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAdminLiveHoursQuery } from '@/hooks/queries/use-admin';
import { useDebounce } from '@/hooks/use-debounce';
import { cn } from '@/utils/cn';
import { getTodayVnDateInput } from '@/utils/date';
import { formatDuration, formatNumber } from '@/utils/format';

const WEEKDAY_HEADERS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function formatHours(hours: number): string {
  if (hours <= 0) return '0g';
  return `${hours.toLocaleString('vi-VN', {
    minimumFractionDigits: hours % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 2,
  })}g`;
}

export function AdminLiveHoursPanel() {
  const todayKey = useMemo(() => getTodayVnDateInput(), []);
  const [period, setPeriod] = useState<LiveHoursPeriod>('week');
  const [anchorDate, setAnchorDate] = useState<string>(todayKey);
  const [platform, setPlatform] = useState<string>('ALL');
  const [includePending, setIncludePending] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const debouncedSearch = useDebounce(search, 300);

  const [chartView, setChartView] = useState<'hourly' | 'weekly'>('hourly');
  const [sortBy, setSortBy] = useState<'duration' | 'quantity'>('duration');

  const { data, isLoading, isPlaceholderData } = useAdminLiveHoursQuery({
    period,
    date: anchorDate,
    platform,
    includePending,
    search: debouncedSearch,
  });

  const sortedUsers = useMemo(() => {
    const list = [...(data?.users ?? [])];
    if (sortBy === 'quantity') {
      return list.sort(
        (a, b) =>
          b.sessionsCount - a.sessionsCount || b.totalMinutes - a.totalMinutes,
      );
    }
    return list.sort(
      (a, b) =>
        b.totalMinutes - a.totalMinutes || b.sessionsCount - a.sessionsCount,
    );
  }, [data?.users, sortBy]);

  const topByDuration = useMemo(
    () =>
      [...(data?.users ?? [])]
        .sort(
          (a, b) =>
            b.totalMinutes - a.totalMinutes || b.sessionsCount - a.sessionsCount,
        )
        .slice(0, 3),
    [data?.users],
  );

  const topByQuantity = useMemo(
    () =>
      [...(data?.users ?? [])]
        .sort(
          (a, b) =>
            b.sessionsCount - a.sessionsCount || b.totalMinutes - a.totalMinutes,
        )
        .slice(0, 3),
    [data?.users],
  );

  const stepDays = period === 'week' ? 7 : 1;

  return (
    <div className="space-y-5 min-w-0">
      {/* Filter Controls Card */}
      <div className="rounded-2xl sm:rounded-3xl bg-white border border-slate-200/70 p-4 sm:p-5 shadow-[0_8px_28px_rgba(17,19,24,0.04)] min-w-0 overflow-hidden space-y-3.5 sm:space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs
            value={period}
            onValueChange={(v) => setPeriod(v as LiveHoursPeriod)}
            className="w-full sm:w-auto"
          >
            <TabsList className="grid w-full grid-cols-3 sm:w-auto sm:inline-flex bg-slate-100 border border-slate-200/80">
              <TabsTrigger
                value="day"
                indicatorClassName="bg-[#111318]"
                className="px-2.5 sm:px-4 text-xs text-slate-600 data-[state=active]:text-white whitespace-nowrap"
              >
                Theo Ngày
              </TabsTrigger>
              <TabsTrigger
                value="week"
                indicatorClassName="bg-[#111318]"
                className="px-2.5 sm:px-4 text-xs text-slate-600 data-[state=active]:text-white whitespace-nowrap"
              >
                Theo Tuần
              </TabsTrigger>
              <TabsTrigger
                value="all"
                indicatorClassName="bg-[#111318]"
                className="px-2.5 sm:px-4 text-xs text-slate-600 data-[state=active]:text-white whitespace-nowrap"
              >
                Toàn cuộc thi
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {period !== 'all' && (
            <div className="flex items-center gap-1.5 w-full sm:w-auto">
              <button
                type="button"
                aria-label="Lùi kỳ trước"
                onClick={() =>
                  setAnchorDate((prev) => shiftDateKey(prev, -stepDays))
                }
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 active:scale-95 transition-transform cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <Input
                type="date"
                aria-label="Chọn ngày mốc"
                value={anchorDate}
                onChange={(e) => {
                  if (e.target.value) setAnchorDate(e.target.value);
                }}
                className="h-10 flex-1 sm:flex-none sm:w-36 rounded-full bg-slate-50 text-xs font-bold tabular-nums"
              />
              <button
                type="button"
                aria-label="Tiến kỳ sau"
                onClick={() =>
                  setAnchorDate((prev) => shiftDateKey(prev, stepDays))
                }
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 active:scale-95 transition-transform cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              {anchorDate !== todayKey && (
                <button
                  type="button"
                  onClick={() => setAnchorDate(todayKey)}
                  className="h-10 shrink-0 rounded-full bg-[#111318] px-3 text-[11px] font-bold text-white active:scale-95 transition-transform cursor-pointer"
                >
                  Hôm nay
                </button>
              )}
            </div>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-12 items-center">
          <div className="sm:col-span-5 relative">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên thí sinh, SĐT hoặc mã nhân viên..."
              className="h-10 rounded-full bg-slate-50 pl-9 text-xs"
            />
          </div>

          <div className="sm:col-span-3">
            <Select value={platform} onValueChange={setPlatform}>
              <SelectTrigger
                aria-label="Lọc nền tảng"
                className="h-10 rounded-full bg-slate-50 text-xs font-semibold"
              >
                <SelectValue placeholder="Tất cả nền tảng" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Tất cả nền tảng</SelectItem>
                <SelectItem value={Platform.TIKTOK}>TikTok Live</SelectItem>
                <SelectItem value={Platform.FACEBOOK}>Facebook Live</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="sm:col-span-4 flex items-center justify-between gap-2 rounded-full bg-slate-50 border border-slate-200/80 px-3.5 py-2">
            <span className="text-xs font-bold text-slate-700">
              Tính cả phiên Chờ duyệt
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={includePending}
              aria-label="Tính cả phiên đang chờ duyệt"
              onClick={() => setIncludePending((v) => !v)}
              className={cn(
                'relative inline-flex h-5 w-10 shrink-0 items-center rounded-full transition-colors cursor-pointer',
                includePending ? 'bg-[#111318]' : 'bg-slate-300',
              )}
            >
              <span
                className={cn(
                  'inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform',
                  includePending ? 'translate-x-5' : 'translate-x-1',
                )}
              />
            </button>
          </div>
        </div>

        {data?.rangeLabel && (
          <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-indigo-500" />
            Khoảng thống kê: <strong className="text-[#111318]">{data.rangeLabel}</strong> (UTC+7 •{' '}
            {includePending ? 'Hợp lệ + Chờ duyệt' : 'Chỉ phiên Hợp lệ'})
          </p>
        )}
      </div>

      {/* 4 KPI Summary Cards (2x2 Compact Grid on Mobile) */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 sm:h-32 rounded-3xl" />
          ))}
        </div>
      ) : (
        <div
          className={cn(
            'grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4 transition-opacity',
            isPlaceholderData && 'opacity-70',
          )}
        >
          <div className="rounded-2xl sm:rounded-3xl bg-[#EEF2FF] border border-indigo-200/60 p-3.5 sm:p-5 space-y-1.5 sm:space-y-2 min-w-0">
            <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs font-bold text-indigo-900/75">
              <span className="truncate">Tổng giờ LIVE</span>
              <Clock className="h-4 w-4 shrink-0 text-indigo-600" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-[#111318] tabular-nums">
              {formatHours(data?.summary.totalHours ?? 0)}
            </p>
            <p className="text-[11px] sm:text-xs font-semibold text-indigo-950/75 tabular-nums truncate">
              {formatDuration(data?.summary.totalMinutes ?? 0)}
            </p>
          </div>

          <div className="rounded-2xl sm:rounded-3xl bg-[#ECFDF5] border border-emerald-200/60 p-3.5 sm:p-5 space-y-1.5 sm:space-y-2 min-w-0">
            <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs font-bold text-emerald-900/75">
              <span className="truncate">Tổng số phiên</span>
              <Flame className="h-4 w-4 shrink-0 text-emerald-600" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-[#111318] tabular-nums">
              {formatNumber(data?.summary.totalSessions ?? 0)}
            </p>
            <p className="text-[11px] sm:text-xs font-semibold text-emerald-950/75 tabular-nums truncate">
              {formatNumber(data?.summary.activeContestants ?? 0)} thí sinh
            </p>
          </div>

          <div className="rounded-2xl sm:rounded-3xl bg-[#FFF7ED] border border-amber-200/70 p-3.5 sm:p-5 space-y-1.5 sm:space-y-2 min-w-0">
            <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs font-bold text-amber-900/75">
              <span className="truncate">TB / Thí sinh</span>
              <Users className="h-4 w-4 shrink-0 text-amber-600" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-[#111318] tabular-nums">
              {formatHours(data?.summary.avgHoursPerUser ?? 0)}
            </p>
            <p className="text-[11px] sm:text-xs font-semibold text-amber-950/75 truncate">
              Mỗi người hoạt động
            </p>
          </div>

          <div className="rounded-2xl sm:rounded-3xl bg-[#F0F9FF] border border-sky-200/60 p-3.5 sm:p-5 space-y-1.5 sm:space-y-2 min-w-0">
            <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs font-bold text-sky-900/75">
              <span className="truncate">Giờ cao điểm</span>
              <Sparkles className="h-4 w-4 shrink-0 text-sky-600" />
            </div>
            <p className="text-xl sm:text-3xl font-black text-[#111318] tabular-nums truncate">
              {data?.summary.peakHourLabel ?? '—'}
            </p>
            <p className="text-[11px] sm:text-xs font-semibold text-sky-950/75 truncate">
              Đông nhất: <strong>{data?.summary.peakWeekdayLabel ?? '—'}</strong>
            </p>
          </div>
        </div>
      )}

      {/* Top Award Podiums: Giải Thời Lượng & Giải Số Lượng */}
      <div className="grid gap-4 lg:grid-cols-2 min-w-0">
        <div className="rounded-2xl sm:rounded-3xl bg-white border border-slate-200/70 p-4 sm:p-5 shadow-[0_8px_28px_rgba(17,19,24,0.04)] min-w-0 overflow-hidden space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#111318] flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <Trophy className="h-4 w-4" />
              </span>
              Top Giải Thời lượng (Tổng giờ LIVE)
            </h3>
            <span className="shrink-0 whitespace-nowrap rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
              Bền bỉ nhất
            </span>
          </div>
          {topByDuration.length === 0 ? (
            <p className="text-xs text-slate-500 py-3">
              Chưa có dữ liệu phiên LIVE trong khoảng thời gian này.
            </p>
          ) : (
            <div className="space-y-2">
              {topByDuration.map((u, idx) => (
                <div
                  key={u.userId}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-slate-50/90 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={cn(
                        'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black',
                        idx === 0
                          ? 'bg-amber-400 text-[#111318]'
                          : idx === 1
                            ? 'bg-slate-200 text-slate-800'
                            : 'bg-orange-200 text-orange-900',
                      )}
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#111318] truncate">
                        {u.fullName}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {u.sessionsCount} phiên • Khung chính {u.peakHourLabel}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-900 tabular-nums whitespace-nowrap">
                    {formatHours(u.totalHours)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl sm:rounded-3xl bg-white border border-slate-200/70 p-4 sm:p-5 shadow-[0_8px_28px_rgba(17,19,24,0.04)] min-w-0 overflow-hidden space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#111318] flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                <Award className="h-4 w-4" />
              </span>
              Top Giải Số lượng (Nhiều phiên LIVE)
            </h3>
            <span className="shrink-0 whitespace-nowrap rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800">
              Chăm chỉ nhất
            </span>
          </div>
          {topByQuantity.length === 0 ? (
            <p className="text-xs text-slate-500 py-3">
              Chưa có dữ liệu phiên LIVE trong khoảng thời gian này.
            </p>
          ) : (
            <div className="space-y-2">
              {topByQuantity.map((u, idx) => (
                <div
                  key={u.userId}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-slate-50/90 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={cn(
                        'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black',
                        idx === 0
                          ? 'bg-indigo-500 text-white'
                          : idx === 1
                            ? 'bg-slate-200 text-slate-800'
                            : 'bg-sky-200 text-sky-900',
                      )}
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#111318] truncate">
                        {u.fullName}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        Tổng {formatHours(u.totalHours)} • TB {u.avgMinutesPerSession}p/phiên
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-black text-indigo-900 tabular-nums whitespace-nowrap">
                    {u.sessionsCount} phiên
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Distribution Bar Chart: 24-Hour (00h..23h) OR Weekly (T2..CN) */}
      <div className="rounded-2xl sm:rounded-3xl bg-white border border-slate-200/70 p-4 sm:p-6 shadow-[0_8px_28px_rgba(17,19,24,0.04)] min-w-0 overflow-hidden space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-[#111318]">
              {chartView === 'hourly'
                ? 'Phân bổ số giờ LIVE theo 24 khung giờ (00h – 23h UTC+7)'
                : 'Tổng số giờ LIVE theo các ngày trong tuần (T2 – CN)'}
            </h3>
            <p className="text-xs text-slate-500">
              Tính chính xác theo từng phút phiên LIVE diễn ra trong múi giờ Việt Nam.
            </p>
          </div>
          <div className="grid grid-cols-2 w-full sm:w-auto sm:inline-flex rounded-full bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setChartView('hourly')}
              className={cn(
                'rounded-full px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer',
                chartView === 'hourly'
                  ? 'bg-[#111318] text-white'
                  : 'text-slate-600 hover:text-[#111318]',
              )}
            >
              Theo Khung giờ
            </button>
            <button
              type="button"
              onClick={() => setChartView('weekly')}
              className={cn(
                'rounded-full px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer',
                chartView === 'weekly'
                  ? 'bg-[#111318] text-white'
                  : 'text-slate-600 hover:text-[#111318]',
              )}
            >
              Theo Thứ (T2–CN)
            </button>
          </div>
        </div>

        <div className="h-56 sm:h-64 w-full min-w-0 overflow-hidden">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={
                chartView === 'hourly'
                  ? (data?.hourlyBreakdown ?? [])
                  : (data?.weeklyBreakdown ?? [])
              }
              margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#E2E8F0"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                minTickGap={14}
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
                unit="g"
              />
              <Tooltip
                contentStyle={{
                  borderRadius: '16px',
                  border: '1px solid #E2E8F0',
                  boxShadow: '0 8px 24px rgba(15,23,42,0.08)',
                  fontSize: '12px',
                }}
              />
              <Bar
                dataKey="hours"
                name="Số giờ LIVE"
                fill={chartView === 'hourly' ? '#6366F1' : '#10B981'}
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Per-User Detailed Live Hours Breakdown (Mobile Cards + Desktop Table) */}
      <div className="rounded-2xl sm:rounded-3xl bg-white border border-slate-200/70 p-4 sm:p-6 shadow-[0_8px_28px_rgba(17,19,24,0.04)] min-w-0 overflow-hidden space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-[#111318]">
              Bảng chi tiết giờ LIVE từng thí sinh ({sortedUsers.length})
            </h3>
            <p className="text-xs text-slate-500">
              {period === 'week'
                ? 'Hiển thị tổng giờ LIVE của từng thí sinh chi tiết từ Thứ 2 đến Chủ Nhật.'
                : 'Hiển thị tổng giờ LIVE chia theo 4 khung giờ trong ngày (Đêm / Sáng / Chiều / Tối).'}
            </p>
          </div>
          <div className="grid grid-cols-2 w-full sm:w-auto sm:inline-flex rounded-full bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setSortBy('duration')}
              className={cn(
                'rounded-full px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap',
                sortBy === 'duration'
                  ? 'bg-[#111318] text-white'
                  : 'text-slate-600 hover:text-[#111318]',
              )}
            >
              Theo Giờ LIVE
            </button>
            <button
              type="button"
              onClick={() => setSortBy('quantity')}
              className={cn(
                'rounded-full px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap',
                sortBy === 'quantity'
                  ? 'bg-[#111318] text-white'
                  : 'text-slate-600 hover:text-[#111318]',
              )}
            >
              Theo Số phiên
            </button>
          </div>
        </div>

        {sortedUsers.length === 0 ? (
          <div className="rounded-2xl bg-slate-50 p-10 text-center text-sm text-slate-500">
            Chưa có thí sinh nào phát sinh giờ LIVE trong khoảng thời gian đã chọn.
          </div>
        ) : (
          <>
            {/* Mobile Card View (< md) — Zero Horizontal Scrolling */}
            <div className="space-y-2.5 md:hidden">
              {sortedUsers.map((u, idx) => (
                <div
                  key={u.userId}
                  className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#111318] text-[11px] font-black text-white tabular-nums">
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#111318] truncate">
                          {u.fullName}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate tabular-nums">
                          {u.phone}
                          {u.employeeCode ? ` • ${u.employeeCode}` : ''}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-indigo-100 px-2.5 py-1 text-xs font-black text-indigo-800 tabular-nums">
                      {formatHours(u.totalHours)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 tabular-nums">
                    <span>
                      <strong className="text-[#111318]">{u.sessionsCount}</strong> phiên
                      {u.pendingSessions > 0 && (
                        <span className="ml-1 text-amber-700">
                          ({u.pendingSessions} chờ)
                        </span>
                      )}
                    </span>
                    <span>Giờ chính: <strong>{u.peakHourLabel}</strong></span>
                  </div>

                  {period === 'week' ? (
                    <div className="grid grid-cols-7 gap-1 pt-1 border-t border-slate-200/70">
                      {WEEKDAY_HEADERS.map((day, dIdx) => {
                        const hrs = u.byWeekdayHours[dIdx] ?? 0;
                        return (
                          <div
                            key={day}
                            className={cn(
                              'rounded-lg py-1 text-center',
                              hrs > 0
                                ? 'bg-emerald-100/80 text-emerald-800'
                                : 'bg-white text-slate-300',
                            )}
                          >
                            <p className="text-[9px] font-bold">{day}</p>
                            <p className="text-[10px] font-black tabular-nums">
                              {hrs > 0 ? formatHours(hrs) : '–'}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="grid grid-cols-4 gap-1.5 pt-1 border-t border-slate-200/70">
                      {[
                        { label: 'Đêm', val: u.nightHours },
                        { label: 'Sáng', val: u.morningHours },
                        { label: 'Chiều', val: u.afternoonHours },
                        { label: 'Tối', val: u.eveningHours },
                      ].map((slot) => (
                        <div
                          key={slot.label}
                          className={cn(
                            'rounded-lg py-1 text-center',
                            slot.val > 0
                              ? 'bg-indigo-100/70 text-indigo-900'
                              : 'bg-white text-slate-300',
                          )}
                        >
                          <p className="text-[10px] font-semibold">{slot.label}</p>
                          <p className="text-[11px] font-black tabular-nums">
                            {slot.val > 0 ? formatHours(slot.val) : '–'}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Desktop Full Table (>= md) */}
            <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200/80">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <tr>
                  <th className="px-3 py-3 whitespace-nowrap">#</th>
                  <th className="px-3 py-3 whitespace-nowrap">Thí sinh</th>
                  <th className="px-3 py-3 whitespace-nowrap">Tổng giờ</th>
                  <th className="px-3 py-3 whitespace-nowrap">Số phiên</th>
                  {period === 'week' ? (
                    WEEKDAY_HEADERS.map((day) => (
                      <th
                        key={day}
                        className="px-2.5 py-3 text-center whitespace-nowrap"
                      >
                        {day}
                      </th>
                    ))
                  ) : (
                    <>
                      <th className="px-2.5 py-3 text-center whitespace-nowrap">
                        Đêm (0–6h)
                      </th>
                      <th className="px-2.5 py-3 text-center whitespace-nowrap">
                        Sáng (6–12h)
                      </th>
                      <th className="px-2.5 py-3 text-center whitespace-nowrap">
                        Chiều (12–18h)
                      </th>
                      <th className="px-2.5 py-3 text-center whitespace-nowrap">
                        Tối (18–24h)
                      </th>
                    </>
                  )}
                  <th className="px-3 py-3 whitespace-nowrap">Giờ chính</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedUsers.map((u, idx) => (
                  <tr key={u.userId} className="hover:bg-slate-50/70">
                    <td className="px-3 py-3 font-black text-slate-500 tabular-nums">
                      #{idx + 1}
                    </td>
                    <td className="px-3 py-3 min-w-[160px]">
                      <p className="font-bold text-[#111318]">{u.fullName}</p>
                      <p className="text-[11px] text-slate-500">
                        {u.phone}
                        {u.employeeCode ? ` • ${u.employeeCode}` : ''}
                      </p>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 font-black text-indigo-800 tabular-nums">
                        {formatHours(u.totalHours)}
                      </span>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap font-bold text-[#111318] tabular-nums">
                      {u.sessionsCount} phiên
                      {u.pendingSessions > 0 && (
                        <span className="ml-1 text-[10px] font-semibold text-amber-700">
                          ({u.pendingSessions} chờ)
                        </span>
                      )}
                    </td>
                    {period === 'week' ? (
                      u.byWeekdayHours.map((hrs, dIdx) => (
                        <td
                          key={dIdx}
                          className={cn(
                            'px-2.5 py-3 text-center tabular-nums whitespace-nowrap',
                            hrs > 0
                              ? 'font-bold text-emerald-700'
                              : 'text-slate-300',
                          )}
                        >
                          {hrs > 0 ? formatHours(hrs) : '—'}
                        </td>
                      ))
                    ) : (
                      <>
                        <td className="px-2.5 py-3 text-center tabular-nums text-slate-600">
                          {u.nightHours > 0 ? formatHours(u.nightHours) : '—'}
                        </td>
                        <td className="px-2.5 py-3 text-center tabular-nums text-slate-600">
                          {u.morningHours > 0 ? formatHours(u.morningHours) : '—'}
                        </td>
                        <td className="px-2.5 py-3 text-center tabular-nums text-slate-600">
                          {u.afternoonHours > 0
                            ? formatHours(u.afternoonHours)
                            : '—'}
                        </td>
                        <td className="px-2.5 py-3 text-center tabular-nums font-bold text-indigo-700">
                          {u.eveningHours > 0 ? formatHours(u.eveningHours) : '—'}
                        </td>
                      </>
                    )}
                    <td className="px-3 py-3 whitespace-nowrap font-semibold text-slate-700 tabular-nums">
                      {u.peakHourLabel}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
