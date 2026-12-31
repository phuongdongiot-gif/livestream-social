'use client';

import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  Banknote,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  FileSpreadsheet,
  Heart,
  Loader2,
  Megaphone,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AdminShell } from '@/components/admin-shell';
import { AdminLiveHoursPanel } from '@/components/features/admin-live-hours-panel';
import { DailyRecapModal } from '@/components/features/daily-recap-modal';
import { AdminDashboardSkeleton } from '@/components/features/page-skeletons';
import { PlatformBadge, StatusBadge } from '@/components/status-badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  useAdminOverviewQuery,
  useAdminSubmissionsQuery,
  useExportSubmissionsCsvMutation,
} from '@/hooks/queries/use-admin';
import { useLeaderboardQuery } from '@/hooks/queries/use-leaderboard';
import { cn } from '@/utils/cn';
import { formatVnDateShort, getTodayVnDateInput } from '@/utils/date';
import { triggerBlobDownload } from '@/utils/download';
import { ApiError } from '@/utils/error';
import { formatCompactVnd, formatNumber, formatVnd } from '@/utils/format';
import {
  computeSubmissionQualityStats,
  filterRecentSessions,
} from '@/utils/submission';
import { toast } from 'sonner';

const PASTEL_SESSION_STYLES = [
  'bg-[#D7D9FF] text-[#141628]', // Lavender-Periwinkle (Image 2 Card 1)
  'bg-[#C8E7FC] text-[#102231]', // Sky Blue (Image 2 Card 2)
  'bg-[#D9F7C6] text-[#162914]', // Mint Lime (Image 2 Card 3)
  'bg-[#FDE2EB] text-[#2F1420]', // Soft Blush
];

const AVATAR_PASTELS = [
  'bg-[#D7D9FF] text-[#1E1F4B]',
  'bg-[#C8E7FC] text-[#0E3A5A]',
  'bg-[#D9F7C6] text-[#1F4B1C]',
  'bg-[#FDE2EB] text-[#6B1F3A]',
];

const RAINBOW_TICKS = [
  'bg-[#B8F2A6]',
  'bg-[#A4EBF3]',
  'bg-[#89CFF0]',
  'bg-[#B9B8FF]',
  'bg-[#D5B8FF]',
  'bg-[#F8BBD0]',
  'bg-[#FDE2A7]',
];

export default function AdminOverviewPage() {
  const [activeTab, setActiveTab] = useState<'overview' | 'live-hours'>(
    'overview',
  );
  const [recapOpen, setRecapOpen] = useState(false);
  const [chartDays, setChartDays] = useState<7 | 14>(14);
  const [sessionSearch, setSessionSearch] = useState('');

  const { data: overview, isLoading } = useAdminOverviewQuery(true);
  const { data: recentSubs } = useAdminSubmissionsQuery(
    { page: 1, pageSize: 20 },
    true,
  );
  const { data: leaders = [] } = useLeaderboardQuery({ period: 'all' });
  const exportMutation = useExportSubmissionsCsvMutation();

  const handleQuickExport = async () => {
    try {
      const blob = await exportMutation.mutateAsync({ format: 'xlsx' });
      triggerBlobDownload(
        blob,
        `bao-cao-livestream-${getTodayVnDateInput()}.xlsx`,
      );
      toast.success('Đã xuất file Excel (.xlsx chuẩn bảng đẹp • 2 sheet) thành công!');
    } catch (error) {
      const msg =
        error instanceof ApiError ? error.message : 'Không thể xuất file Excel';
      toast.error(msg);
    }
  };

  const allRecent = useMemo(() => recentSubs?.items ?? [], [recentSubs?.items]);

  const filteredSessions = useMemo(
    () => filterRecentSessions(allRecent, sessionSearch, 4),
    [allRecent, sessionSearch],
  );

  const chartSeries = useMemo(() => {
    const points = overview?.dailyChart ?? [];
    const sliced = chartDays === 7 ? points.slice(-7) : points;
    return sliced.map((pt) => ({
      date: formatVnDateShort(pt.date),
      approved: pt.approved,
      total: pt.total,
      needsReview: pt.needsReview,
    }));
  }, [overview?.dailyChart, chartDays]);

  const { avgConfidence, brandingRate } = useMemo(
    () => computeSubmissionQualityStats(allRecent),
    [allRecent],
  );

  const approvalRate = Math.round(overview?.approvalRate ?? 0);

  return (
    <AdminShell>
      {isLoading || !overview ? (
        <AdminDashboardSkeleton />
      ) : (
        <div className="space-y-5 sm:space-y-6 min-w-0">
          {/* Editorial Clean Title Row (Reference Image 2) */}
          <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-4xl font-semibold tracking-tight text-[#111318]">
                Dashboard
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-500">
                Tổng quan cuộc thi Livestream •{' '}
                <strong className="text-[#111318] tabular-nums">
                  {formatNumber(overview.totalSubmissions)}
                </strong>{' '}
                phiên nộp •{' '}
                <strong className="text-[#111318] tabular-nums">
                  {formatNumber(overview.totalViews)}
                </strong>{' '}
                lượt xem hợp lệ
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full sm:w-auto">
              {/* Compact Status Summary Chips */}
              <div className="grid grid-cols-2 sm:flex items-center gap-2">
                <span className="inline-flex h-10 items-center justify-center sm:justify-start gap-2 rounded-xl sm:rounded-full bg-white px-3.5 text-xs font-bold text-slate-700 shadow-xs border border-slate-200/80 tabular-nums">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Hợp lệ: {overview.approvedCount}
                </span>
                <Link
                  href="/admin/review"
                  className="inline-flex h-10 items-center justify-center sm:justify-start gap-2 rounded-xl sm:rounded-full bg-[#111318] px-3.5 text-xs font-bold text-white shadow-xs hover:bg-slate-800 active:scale-95 transition-all tabular-nums"
                >
                  <span
                    className={cn(
                      'h-2 w-2 rounded-full',
                      overview.needsReviewCount > 0
                        ? 'bg-rose-400 animate-pulse'
                        : 'bg-emerald-400',
                    )}
                  />
                  Chờ duyệt: {overview.needsReviewCount}
                </Link>
              </div>

              {/* Distinct Primary Action Buttons: 19h Recap + Export Excel */}
              <div className="grid grid-cols-2 sm:flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRecapOpen(true)}
                  data-testid="open-daily-recap-btn"
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl sm:rounded-full border border-amber-300/90 bg-amber-50 px-3.5 text-xs font-extrabold text-amber-950 shadow-xs hover:bg-amber-100 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                >
                  <Megaphone className="h-4 w-4 text-amber-700 shrink-0" />
                  <span>Bảng tin 19h</span>
                </button>
                <button
                  type="button"
                  onClick={handleQuickExport}
                  disabled={exportMutation.isPending}
                  className="group inline-flex h-10 items-center justify-center gap-1.5 rounded-xl sm:rounded-full border border-emerald-300/90 bg-emerald-50 px-3.5 text-xs font-extrabold text-emerald-900 shadow-xs hover:bg-emerald-100 active:scale-[0.98] disabled:opacity-60 transition-all cursor-pointer whitespace-nowrap"
                >
                  {exportMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin text-emerald-700 shrink-0" />
                  ) : (
                    <FileSpreadsheet className="h-4 w-4 text-emerald-700 shrink-0" />
                  )}
                  <span>Xuất Excel</span>
                </button>
              </div>
            </div>
          </div>

          {/* Prize Pool & Session Payout Budget Bar */}
          {(overview.totalPrizePoolVnd ?? 0) > 0 && (
            <div className="admin-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
                  <Banknote className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#111318]">
                    Giải ngân thưởng phiên ({formatVnd(overview.rewardPerSessionVnd ?? 60_000)}/phiên hợp lệ)
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    Đã ghi nhận{' '}
                    <strong className="text-emerald-700">
                      {formatVnd(overview.estimatedDisbursedVnd ?? 0)}
                    </strong>{' '}
                    ({overview.approvedCount} phiên) • Còn lại{' '}
                    <strong className="text-[#111318]">
                      {formatVnd(
                        overview.remainingPrizePoolVnd ??
                          overview.totalPrizePoolVnd ??
                          100_000_000,
                      )}
                    </strong>{' '}
                    / Quỹ {formatCompactVnd(overview.totalPrizePoolVnd ?? 100_000_000)}
                  </p>
                </div>
              </div>
              <div className="w-full sm:w-52 shrink-0 space-y-1">
                <div className="flex justify-between text-[11px] font-bold text-slate-500 tabular-nums">
                  <span>Tiến độ quỹ thưởng</span>
                  <span>
                    {Math.min(
                      100,
                      Math.round(
                        ((overview.estimatedDisbursedVnd ?? 0) /
                          Math.max(1, overview.totalPrizePoolVnd ?? 100_000_000)) *
                          1000,
                      ) / 10,
                    )}
                    %
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                    style={{
                      width: `${Math.min(
                        100,
                        ((overview.estimatedDisbursedVnd ?? 0) /
                          Math.max(1, overview.totalPrizePoolVnd ?? 100_000_000)) *
                          100,
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Dashboard Sub-View Switcher: Overview vs Day/Hour/Week Live Hours & Awards */}
          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as 'overview' | 'live-hours')}
            className="w-full sm:w-auto"
          >
            <TabsList className="grid w-full grid-cols-2 sm:w-auto sm:inline-flex bg-white border border-slate-200/80 shadow-xs">
              <TabsTrigger
                value="overview"
                indicatorClassName="bg-[#111318]"
                className="px-3 sm:px-5 text-xs text-slate-600 data-[state=active]:text-white whitespace-nowrap"
                data-testid="admin-tab-overview"
              >
                Tổng quan cuộc thi
              </TabsTrigger>
              <TabsTrigger
                value="live-hours"
                indicatorClassName="bg-[#111318]"
                className="px-3 sm:px-5 text-xs text-slate-600 data-[state=active]:text-white whitespace-nowrap"
                data-testid="admin-tab-live-hours"
              >
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Giờ LIVE<span className="hidden sm:inline"> (Ngày • Giờ • Tuần)</span>
                </span>
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {activeTab === 'live-hours' ? (
            <AdminLiveHoursPanel />
          ) : (
            /* ASYMMETRIC 2-COLUMN BENTO LAYOUT (Exact Mirror of Reference Image 2) */
            <div className="grid gap-5 xl:grid-cols-12 items-start min-w-0">
            {/* LEFT COLUMN: Pastel Stacked Sessions Card ("Select a course" style) */}
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="xl:col-span-4 min-w-0 overflow-hidden admin-card rounded-2xl sm:rounded-[28px] p-4 sm:p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-[#111318]">
                    Phiên LIVE gần đây
                  </h2>
                  <p className="text-xs text-slate-500">
                    Bấm vào phiên để mở hậu kiểm nhanh
                  </p>
                </div>
                <Link
                  href="/admin/submissions"
                  aria-label="Mở tất cả bài nộp"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>

              {/* Rounded Pill Search Input + Black Circle Icon Button */}
              <div className="relative flex items-center">
                <input
                  type="text"
                  value={sessionSearch}
                  onChange={(e) => setSessionSearch(e.target.value)}
                  placeholder="Tìm thí sinh, SĐT..."
                  aria-label="Tìm phiên LIVE gần đây"
                  className="h-11 w-full rounded-full bg-[#F3F5F9] pl-4 pr-12 text-xs font-medium text-[#111318] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#111318]/15"
                />
                <span className="pointer-events-none absolute right-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-[#111318] text-white">
                  <Search className="h-3.5 w-3.5" />
                </span>
              </div>

              {/* Pastel Stacked Cards */}
              {filteredSessions.length === 0 ? (
                <div className="rounded-2xl bg-[#F3F5F9] py-10 px-4 text-center text-xs font-medium text-slate-500">
                  Chưa có phiên LIVE nào khớp bộ lọc.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredSessions.map((item, idx) => {
                    const pastelClass =
                      PASTEL_SESSION_STYLES[idx % PASTEL_SESSION_STYLES.length];
                    return (
                      <Link
                        key={item.id}
                        href={`/admin/review?id=${item.id}`}
                        className={cn(
                          'block rounded-[22px] p-4 transition-all hover:-translate-y-0.5 hover:shadow-md',
                          pastelClass,
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-extrabold leading-snug truncate">
                            {item.user?.fullName || 'Thí sinh'}
                          </h3>
                          <StatusBadge status={item.status} />
                        </div>
                        <p className="mt-1 text-xs opacity-75 tabular-nums">
                          {item.durationMinutes} phút •{' '}
                          {formatNumber(item.viewsCount)} lượt xem •{' '}
                          {formatNumber(item.interactionsCount)} tương tác
                        </p>

                        <div className="mt-3.5 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold opacity-85 tabular-nums">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#111318] text-white">
                              <Calendar className="h-3 w-3" />
                            </span>
                            {formatVnDateShort(item.submittedAt.slice(0, 10))}
                          </span>
                          <PlatformBadge platform={item.platform} />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </motion.section>

            {/* RIGHT COLUMN: Performance Chart + Bottom 2 Split Cards */}
            <div className="xl:col-span-8 min-w-0 space-y-5">
              {/* TOP RIGHT CARD: Performance Chart (Striped Area Chart + Black Floating Tooltip) */}
              <motion.section
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.05 }}
                className="admin-card rounded-2xl sm:rounded-[28px] p-4 sm:p-6 space-y-4 min-w-0 overflow-hidden"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-[#111318]">
                      Biểu đồ Hiệu suất
                    </h2>
                    <p className="text-xs text-slate-500">
                      Theo dõi số phiên nộp và tiến độ đạt chuẩn theo ngày (UTC+7)
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-[#60A5FA]" />
                        Hợp lệ
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-[#A78BFA]" />
                        Tổng nộp
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-[#F472B6]" />
                        Chờ duyệt
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-full border border-slate-200 bg-[#F7F9FC] p-0.5 text-xs font-bold">
                      {([7, 14] as const).map((days) => {
                        const isActive = chartDays === days;
                        return (
                          <button
                            key={days}
                            type="button"
                            onClick={() => setChartDays(days)}
                            className={cn(
                              'relative rounded-full px-3 py-1.5 transition-colors active:scale-95',
                              isActive
                                ? 'text-[#111318]'
                                : 'text-slate-500 hover:text-[#111318]',
                            )}
                          >
                            {isActive && (
                              <motion.span
                                layoutId="admin-chart-range"
                                transition={{
                                  type: 'spring',
                                  stiffness: 520,
                                  damping: 36,
                                  mass: 0.65,
                                }}
                                className="absolute inset-0 rounded-full bg-white shadow-xs"
                              />
                            )}
                            <span className="relative z-10">{days} ngày</span>
                          </button>
                        );
                      })}
                    </div>

                    <Link
                      href="/admin/submissions"
                      aria-label="Mở bảng số liệu đầy đủ"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      <ArrowUpRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>

                {/* Striped Multi-Series Area Chart */}
                <div className="h-56 sm:h-64 w-full min-w-0 overflow-hidden">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={chartSeries}
                      margin={{ top: 12, right: 6, left: -20, bottom: 0 }}
                    >
                      <defs>
                        <pattern
                          id="stripeBlue"
                          width="6"
                          height="6"
                          patternUnits="userSpaceOnUse"
                        >
                          <line
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="6"
                            stroke="#60A5FA"
                            strokeWidth="2"
                            strokeOpacity="0.35"
                          />
                        </pattern>
                        <pattern
                          id="stripePink"
                          width="6"
                          height="6"
                          patternUnits="userSpaceOnUse"
                        >
                          <line
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="6"
                            stroke="#F472B6"
                            strokeWidth="2"
                            strokeOpacity="0.3"
                          />
                        </pattern>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#EEF2F6"
                      />
                      <XAxis
                        dataKey="date"
                        minTickGap={16}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: '#94A3B8' }}
                      />
                      <YAxis
                        orientation="right"
                        allowDecimals={false}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: '#94A3B8' }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#111318',
                          border: 'none',
                          borderRadius: '14px',
                          color: '#FFFFFF',
                          fontSize: '12px',
                          fontWeight: 700,
                          boxShadow: '0 10px 25px rgba(17,19,24,0.22)',
                        }}
                        itemStyle={{ color: '#FFFFFF' }}
                        labelStyle={{ color: '#94A3B8', marginBottom: 4 }}
                      />
                      <Area
                        type="monotone"
                        dataKey="total"
                        name="Tổng nộp"
                        stroke="#F472B6"
                        strokeWidth={2}
                        fill="url(#stripePink)"
                      />
                      <Area
                        type="monotone"
                        dataKey="approved"
                        name="Hợp lệ"
                        stroke="#60A5FA"
                        strokeWidth={2.5}
                        fill="url(#stripeBlue)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                {/* Pastel Rainbow Baseline Accent Bar (Image 2 Signature Detail) */}
                <div className="grid grid-cols-7 gap-2 pt-0.5">
                  {RAINBOW_TICKS.map((color, idx) => (
                    <span
                      key={idx}
                      className={cn('h-1.5 rounded-full', color)}
                    />
                  ))}
                </div>
              </motion.section>

              {/* BOTTOM 2-COLUMN SPLIT: "Chỉ số Kiểm định" (Homework) + "Bảng điểm Thí sinh" (Friends Score) */}
              <div className="grid gap-5 md:grid-cols-2 min-w-0">
                {/* Bottom-Left: Homework-style Progress Card */}
                <motion.section
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: 0.1 }}
                  className="admin-card rounded-2xl sm:rounded-[28px] p-4 sm:p-6 space-y-5 min-w-0 overflow-hidden"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-[#111318]">
                        Chỉ số Kiểm định
                      </h2>
                      <p className="text-xs text-slate-500">
                        Theo dõi chất lượng tự động của hệ thống AI
                      </p>
                    </div>
                    <span className="shrink-0 whitespace-nowrap rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700">
                      Hôm nay
                    </span>
                  </div>

                  <div className="space-y-4">
                    {[
                      {
                        title: 'Tỷ lệ phiên hợp lệ',
                        percent: approvalRate,
                        barColor: 'bg-[#7DD3FC]',
                        icon: <CheckCircle2 className="h-4 w-4" />,
                      },
                      {
                        title: 'Độ tin cậy AI Vision',
                        percent: avgConfidence,
                        barColor: 'bg-[#A5B4FC]',
                        icon: <Sparkles className="h-4 w-4" />,
                      },
                      {
                        title: 'Nhận diện content / #hashtag',
                        percent: brandingRate,
                        barColor: 'bg-[#86EFAC]',
                        icon: <ShieldCheck className="h-4 w-4" />,
                      },
                    ].map((row) => (
                      <div
                        key={row.title}
                        className="flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#111318] text-white">
                            {row.icon}
                          </div>
                          <div className="flex-1 min-w-0 space-y-1.5">
                            <p className="text-xs font-bold text-[#111318] truncate">
                              {row.title}
                            </p>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                style={{
                                  width: `${Math.max(4, Math.min(100, row.percent))}%`,
                                }}
                                className={cn(
                                  'h-full rounded-full transition-all duration-500',
                                  row.barColor,
                                )}
                              />
                            </div>
                          </div>
                        </div>
                        <span className="text-xl font-semibold text-[#111318] tabular-nums shrink-0">
                          {row.percent}%
                        </span>
                      </div>
                    ))}
                  </div>
                </motion.section>

                {/* Bottom-Right: Friends Score-style Top Contestants List */}
                <motion.section
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: 0.14 }}
                  className="admin-card rounded-2xl sm:rounded-[28px] p-4 sm:p-6 space-y-5 min-w-0 overflow-hidden"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-[#111318]">
                        Bảng điểm Thí sinh
                      </h2>
                      <p className="text-xs text-slate-500">
                        Xếp hạng điểm tổng hợp thời gian thực
                      </p>
                    </div>
                    <Link
                      href="/leaderboard"
                      className="shrink-0 whitespace-nowrap rounded-full border border-slate-200 bg-white px-3.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      Tất cả
                    </Link>
                  </div>

                  {leaders.length === 0 ? (
                    <div className="rounded-2xl bg-[#F3F5F9] py-8 px-4 text-center text-xs font-medium text-slate-500">
                      Chưa có thí sinh nào có phiên hợp lệ.
                    </div>
                  ) : (
                    <div className="space-y-3.5">
                      {leaders.slice(0, 4).map((entry, idx) => (
                        <div
                          key={entry.userId}
                          className="flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={cn(
                                'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold',
                                AVATAR_PASTELS[idx % AVATAR_PASTELS.length],
                              )}
                            >
                              {entry.fullName.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#111318] truncate">
                                {entry.fullName}
                              </p>
                              <div className="mt-0.5 flex items-center gap-2.5 text-[11px] text-slate-500 tabular-nums">
                                <span className="inline-flex items-center gap-0.5">
                                  <Users className="h-3 w-3" />
                                  {entry.approvedSessions}
                                </span>
                                <span className="inline-flex items-center gap-0.5">
                                  <Clock className="h-3 w-3" />
                                  {entry.totalDurationMinutes}p
                                </span>
                                <span className="inline-flex items-center gap-0.5">
                                  <Eye className="h-3 w-3" />
                                  {formatNumber(entry.totalViews)}
                                </span>
                                <span className="hidden sm:inline-flex items-center gap-0.5">
                                  <Heart className="h-3 w-3" />
                                  {formatNumber(entry.totalInteractions)}
                                </span>
                              </div>
                            </div>
                          </div>
                          <span className="text-xl font-semibold text-[#111318] tabular-nums shrink-0">
                            {formatNumber(entry.score)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {overview.rejectedCount > 0 && (
                    <p className="text-[11px] text-slate-400 border-t border-slate-100 pt-2.5">
                      Đã lọc tự động {overview.rejectedCount} phiên không đạt thể lệ.
                    </p>
                  )}
                </motion.section>
              </div>
            </div>
          </div>
          )}
        </div>
      )}

      <DailyRecapModal
        open={recapOpen}
        onClose={() => setRecapOpen(false)}
        overview={overview}
      />
    </AdminShell>
  );
}
