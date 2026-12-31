'use client';

import { ColumnDef } from '@tanstack/react-table';
import {
  Banknote,
  Clock,
  Crown,
  Eye,
  Flame,
  Gift,
  Heart,
  Layers,
  Search,
  Trophy,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  DEFAULT_DURATION_AWARD_VND,
  DEFAULT_REWARD_PER_SESSION_VND,
  DEFAULT_TOTAL_PRIZE_POOL_VND,
  LeaderboardEntryDto,
  LeaderboardSortBy,
  Platform,
} from 'shared';
import { AppShell } from '@/components/app-shell';
import { ContestCountdownBanner } from '@/components/features/contest-countdown-banner';
import { LeaderboardSkeleton } from '@/components/features/page-skeletons';
import { DataTable } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { PlatformIcon } from '@/components/ui/platform-icon';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  useLeaderboardQuery,
  usePublicContestConfigQuery,
} from '@/hooks/queries/use-leaderboard';
import { useDebounce } from '@/hooks/use-debounce';
import { LeaderboardPeriod } from '@/services/leaderboard.service';
import type { LeaderboardAwardMeta } from '@/types';
import { cn } from '@/utils/cn';
import { formatCompactVnd, formatNumber, formatVnd } from '@/utils/format';
import { buildPodiumOrder } from '@/utils/leaderboard';

function formatHours(minutes: number): string {
  const hours = minutes / 60;
  return `${hours.toLocaleString('vi-VN', {
    minimumFractionDigits: hours > 0 && hours < 10 ? 1 : 1,
    maximumFractionDigits: 1,
  })} giờ`;
}

const AWARD_META: Record<LeaderboardSortBy, LeaderboardAwardMeta> = {
  score: {
    label: 'Tổng điểm',
    shortLabel: 'Tổng điểm',
    subtitle: 'Tính tổng từ các phiên LIVE đạt trạng thái Hợp lệ.',
    formula: 'Điểm = Lượt xem + Tương tác × 5 + Phiên hợp lệ × 500',
    medal1: 'Hạng 1 • Huy chương Vàng',
    medal2: 'Hạng 2 • Huy chương Bạc',
    medal3: 'Hạng 3 • Huy chương Đồng',
  },
  duration: {
    label: 'Giải Thời lượng',
    shortLabel: 'Thời lượng',
    subtitle: 'Vinh danh thí sinh có tổng số giờ phát LIVE hợp lệ cao nhất.',
    formula: 'Xếp hạng theo Tổng giờ LIVE hợp lệ (phụ: Số phiên • Tổng điểm)',
    medal1: 'Top 1 • Giải Thời lượng',
    medal2: 'Top 2 • Giải Thời lượng',
    medal3: 'Top 3 • Giải Thời lượng',
  },
  sessions: {
    label: 'Giải Số lượng',
    shortLabel: 'Số lượng',
    subtitle: 'Vinh danh thí sinh chăm chỉ có nhiều phiên LIVE hợp lệ nhất.',
    formula: 'Xếp hạng theo Tổng số phiên hợp lệ (phụ: Tổng giờ • Tổng điểm)',
    medal1: 'Top 1 • Giải Số lượng',
    medal2: 'Top 2 • Giải Số lượng',
    medal3: 'Top 3 • Giải Số lượng',
  },
};

export default function LeaderboardPage() {
  const [period, setPeriod] = useState<LeaderboardPeriod>('all');
  const [platform, setPlatform] = useState<Platform | 'ALL'>('ALL');
  const [sortBy, setSortBy] = useState<LeaderboardSortBy>('duration');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 200);
  const { data: publicConfig } = usePublicContestConfigQuery();

  const rewardPerSession =
    publicConfig?.rewardPerSessionVnd ?? DEFAULT_REWARD_PER_SESSION_VND;
  const totalPrizePool =
    publicConfig?.totalPrizePoolVnd ?? DEFAULT_TOTAL_PRIZE_POOL_VND;
  const durationAward =
    publicConfig?.durationAwardVnd ?? DEFAULT_DURATION_AWARD_VND;

  const {
    data: entries = [],
    isLoading,
    isPlaceholderData,
  } = useLeaderboardQuery({
    period,
    platform,
    sortBy,
    search: debouncedSearch,
  });

  const award = AWARD_META[sortBy];
  const trimmedSearch = search.trim();
  const top3 = entries.slice(0, 3);
  const podiumOrder = buildPodiumOrder(top3);

  const columns = useMemo<ColumnDef<LeaderboardEntryDto>[]>(
    () => [
      {
        accessorKey: 'rank',
        header: 'Hạng',
        cell: ({ row }) => (
          <span
            className={cn(
              'inline-flex h-8 w-8 items-center justify-center rounded-2xl text-xs font-black tabular-nums',
              row.original.rank === 1
                ? 'bg-[#FFA928] text-[#4E1313]'
                : row.original.rank === 2
                  ? 'bg-[#FF9EC9] text-[#4E1313]'
                  : row.original.rank === 3
                    ? 'bg-[#9CE2EB] text-[#4E1313]'
                    : 'bg-[#4E1313]/10 text-[#4E1313]',
            )}
          >
            #{row.original.rank}
          </span>
        ),
      },
      {
        accessorKey: 'fullName',
        header: 'Thí sinh',
        cell: ({ row }) => (
          <div>
            <p className="font-black text-[#4E1313]">{row.original.fullName}</p>
            <p className="text-xs font-medium text-[#4E1313]/60">
              {row.original.employeeCode
                ? `${row.original.employeeCode} • `
                : ''}
              {formatNumber(row.original.totalDurationMinutes)} phút
            </p>
          </div>
        ),
      },
      {
        accessorKey: 'approvedSessions',
        header: 'Phiên hợp lệ',
        cell: ({ row }) => (
          <span
            className={cn(
              'tabular-nums',
              sortBy === 'sessions'
                ? 'inline-flex rounded-full bg-[#FF9EC9]/35 px-3 py-1 font-black text-[#4E1313]'
                : 'font-bold text-[#4E1313]',
            )}
          >
            {row.original.approvedSessions} phiên
          </span>
        ),
      },
      {
        accessorKey: 'totalDurationMinutes',
        header: 'Thời lượng LIVE',
        cell: ({ row }) => (
          <span
            className={cn(
              'tabular-nums',
              sortBy === 'duration'
                ? 'inline-flex rounded-full bg-[#9CE2EB]/45 px-3 py-1 font-black text-[#4E1313]'
                : 'font-bold text-[#4E1313]/85',
            )}
          >
            {formatHours(row.original.totalDurationMinutes)}
          </span>
        ),
      },
      {
        accessorKey: 'totalViews',
        header: 'Lượt xem',
        cell: ({ row }) => (
          <span className="font-black text-[#4E1313] tabular-nums">
            {formatNumber(row.original.totalViews)}
          </span>
        ),
      },
      {
        accessorKey: 'totalInteractions',
        header: 'Tương tác',
        cell: ({ row }) => (
          <span className="font-bold text-[#4E1313]/85 tabular-nums">
            {formatNumber(row.original.totalInteractions)}
          </span>
        ),
      },
      {
        accessorKey: 'estimatedRewardVnd',
        header: 'Thưởng phiên',
        cell: ({ row }) => {
          const reward =
            row.original.estimatedRewardVnd ??
            row.original.approvedSessions * rewardPerSession;
          return (
            <span className="inline-flex rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-black text-emerald-800 tabular-nums whitespace-nowrap">
              {formatVnd(reward)}
            </span>
          );
        },
      },
      {
        accessorKey: 'score',
        header: 'Điểm',
        cell: ({ row }) => (
          <span
            className={cn(
              'tabular-nums',
              sortBy === 'score'
                ? 'inline-flex rounded-full bg-[#FFA928]/30 px-3 py-1 font-black text-[#4E1313]'
                : 'font-bold text-[#4E1313]/80',
            )}
          >
            {formatNumber(row.original.score)}
          </span>
        ),
      },
    ],
    [sortBy, rewardPerSession],
  );

  return (
    <AppShell>
      <div className="space-y-5">
        <ContestCountdownBanner config={publicConfig} compact />

        {/* Fenica Prize Pool Highlight Strip */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="pop-card-marigold rounded-2xl p-3 sm:p-4 flex items-center gap-2.5">
            <span className="hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#4E1313] text-[#FFA928]">
              <Banknote className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase text-[#4E1313]/75 truncate">
                Thưởng / phiên
              </p>
              <p className="text-sm sm:text-lg font-black text-[#4E1313] tabular-nums">
                {formatVnd(rewardPerSession)}
              </p>
            </div>
          </div>
          <div className="pop-card-aqua rounded-2xl p-3 sm:p-4 flex items-center gap-2.5">
            <span className="hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#4E1313] text-[#9CE2EB]">
              <Clock className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase text-[#4E1313]/75 truncate">
                Giải Thời lượng
              </p>
              <p className="text-sm sm:text-lg font-black text-[#4E1313] tabular-nums">
                {formatCompactVnd(durationAward)}
              </p>
            </div>
          </div>
          <div className="pop-card-pink rounded-2xl p-3 sm:p-4 flex items-center gap-2.5">
            <span className="hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#4E1313] text-[#FF9EC9]">
              <Gift className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase text-[#4E1313]/75 truncate">
                Tổng giải thưởng
              </p>
              <p className="text-sm sm:text-lg font-black text-[#4E1313] tabular-nums">
                {formatCompactVnd(totalPrizePool)}
              </p>
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-black uppercase tracking-tight text-[#4E1313]">
              Bảng Xếp Hạng
            </h1>
            <p className="mt-0.5 text-sm font-semibold text-[#4E1313]/70">
              {award.subtitle}
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Tabs
              value={period}
              onValueChange={(v) => setPeriod(v as LeaderboardPeriod)}
            >
              <TabsList className="grid w-full grid-cols-3 border-2 border-[#4E1313]/10 bg-white sm:w-auto sm:inline-flex">
                <TabsTrigger
                  value="day"
                  indicatorClassName="bg-[#4E1313] shadow-xs"
                  className="text-[#4E1313]/70 hover:text-[#4E1313] data-[state=active]:text-[#FFA928]"
                >
                  Hôm nay
                </TabsTrigger>
                <TabsTrigger
                  value="week"
                  indicatorClassName="bg-[#4E1313] shadow-xs"
                  className="text-[#4E1313]/70 hover:text-[#4E1313] data-[state=active]:text-[#FFA928]"
                >
                  Tuần này
                </TabsTrigger>
                <TabsTrigger
                  value="all"
                  indicatorClassName="bg-[#4E1313] shadow-xs"
                  className="text-[#4E1313]/70 hover:text-[#4E1313] data-[state=active]:text-[#FFA928]"
                >
                  <span className="sm:hidden">Tất cả</span>
                  <span className="hidden sm:inline">Toàn cuộc thi</span>
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="relative w-full sm:w-60">
              <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#4E1313]/45" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên hoặc mã NV..."
                className="h-11 text-base sm:text-sm pl-10 pr-10 border-2 border-[#4E1313]/12 bg-white text-[#4E1313]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-1.5 top-1.5 inline-flex h-8 w-8 items-center justify-center rounded-full text-[#4E1313]/60 hover:bg-[#4E1313]/10 active:scale-90"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Award Category Switcher + Platform Filter */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* 3 Public Award Tabs: Tổng điểm | Giải Thời lượng | Giải Số lượng */}
          <Tabs
            value={sortBy}
            onValueChange={(v) => setSortBy(v as LeaderboardSortBy)}
            className="w-full lg:w-auto"
          >
            <TabsList className="grid w-full grid-cols-3 border-2 border-[#4E1313]/15 bg-[#FFF9F0] sm:w-auto sm:inline-flex">
              <TabsTrigger
                value="score"
                indicatorClassName="bg-[#FFA928] shadow-xs"
                className="px-2.5 sm:px-4 text-xs sm:text-sm font-black text-[#4E1313]/70 hover:text-[#4E1313] data-[state=active]:text-[#4E1313] whitespace-nowrap"
              >
                <Trophy className="h-3.5 w-3.5 shrink-0" />
                <span>Tổng điểm</span>
              </TabsTrigger>
              <TabsTrigger
                value="duration"
                indicatorClassName="bg-[#9CE2EB] shadow-xs"
                className="px-2.5 sm:px-4 text-xs sm:text-sm font-black text-[#4E1313]/70 hover:text-[#4E1313] data-[state=active]:text-[#4E1313] whitespace-nowrap"
              >
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span>
                  <span className="hidden sm:inline">Giải </span>Thời lượng
                </span>
              </TabsTrigger>
              <TabsTrigger
                value="sessions"
                indicatorClassName="bg-[#FF9EC9] shadow-xs"
                className="px-2.5 sm:px-4 text-xs sm:text-sm font-black text-[#4E1313]/70 hover:text-[#4E1313] data-[state=active]:text-[#4E1313] whitespace-nowrap"
              >
                <Layers className="h-3.5 w-3.5 shrink-0" />
                <span>
                  <span className="hidden sm:inline">Giải </span>Số lượng
                </span>
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {/* Platform Filter Tabs (Tất cả / TikTok Live / Facebook Live) */}
          <Tabs
            value={platform}
            onValueChange={(v) => setPlatform(v as Platform | 'ALL')}
            className="w-full lg:w-auto"
          >
            <TabsList className="grid w-full grid-cols-3 border-2 border-[#4E1313]/10 bg-white sm:w-auto sm:inline-flex">
              <TabsTrigger
                value="ALL"
                indicatorClassName="bg-[#4E1313] shadow-xs"
                className="px-2 sm:px-3.5 text-xs sm:text-sm text-[#4E1313]/70 hover:text-[#4E1313] data-[state=active]:text-[#FFA928] whitespace-nowrap"
              >
                <span>
                  Tất cả<span className="hidden sm:inline"> nền tảng</span>
                </span>
              </TabsTrigger>
              <TabsTrigger
                value={Platform.TIKTOK}
                indicatorClassName="bg-[#4E1313] shadow-xs"
                className="px-2 sm:px-3.5 text-xs sm:text-sm text-[#4E1313]/70 hover:text-[#4E1313] data-[state=active]:text-[#FF9EC9] whitespace-nowrap"
              >
                <PlatformIcon
                  platform={Platform.TIKTOK}
                  className="h-3.5 w-3.5 shrink-0"
                />
                <span>
                  TikTok<span className="hidden sm:inline"> Live</span>
                </span>
              </TabsTrigger>
              <TabsTrigger
                value={Platform.FACEBOOK}
                indicatorClassName="bg-[#4E1313] shadow-xs"
                className="px-2 sm:px-3.5 text-xs sm:text-sm text-[#4E1313]/70 hover:text-[#4E1313] data-[state=active]:text-[#9CE2EB] whitespace-nowrap"
              >
                <PlatformIcon
                  platform={Platform.FACEBOOK}
                  className="h-3.5 w-3.5 shrink-0"
                />
                <span>
                  Facebook<span className="hidden sm:inline"> Live</span>
                </span>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {isLoading ? (
          <LeaderboardSkeleton />
        ) : entries.length === 0 ? (
          <EmptyState
            icon={<Search className="h-6 w-6" />}
            title={
              trimmedSearch
                ? `Không tìm thấy thí sinh phù hợp với từ khóa "${trimmedSearch}".`
                : 'Chưa có dữ liệu xếp hạng trong khoảng thời gian này.'
            }
            description="Thử chuyển khoảng thời gian hoặc kiểm tra lại từ khóa tìm kiếm."
          />
        ) : (
          <div
            className={cn(
              'space-y-6 transition-opacity duration-200',
              isPlaceholderData && 'opacity-70',
            )}
          >
            {/* Wuffi Pop Vibrant Podium (Marigold #1, Pop Pink #2, Sky Aqua #3) */}
            {!trimmedSearch && top3.length > 0 && (
              <section
                className={cn(
                  'grid gap-4 pt-2',
                  top3.length === 1
                    ? 'grid-cols-1 max-w-md mx-auto'
                    : top3.length === 2
                      ? 'sm:grid-cols-2 max-w-2xl mx-auto sm:items-end'
                      : 'sm:grid-cols-3 sm:items-end',
                )}
              >
                {podiumOrder.map((entry) => {
                  const isFirst = entry.rank === 1;
                  const isSecond = entry.rank === 2;
                  return (
                    <div
                      key={entry.userId}
                      className={cn(
                        'rounded-2xl sm:rounded-[26px] p-4 sm:p-5 text-center space-y-3 transition-transform',
                        isFirst
                          ? 'order-1 sm:order-2 pop-card-marigold sm:-translate-y-1.5'
                          : isSecond
                            ? 'order-2 sm:order-1 pop-card-pink'
                            : 'order-3 pop-card-aqua',
                      )}
                    >
                      <div className="flex justify-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#4E1313] text-[#FFA928] font-black text-base shadow-sm">
                          {isFirst ? (
                            <Crown className="h-6 w-6" />
                          ) : (
                            `#${entry.rank}`
                          )}
                        </div>
                      </div>

                      <div>
                        <span className="inline-block rounded-full bg-[#FFF9F0] px-3 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#4E1313]">
                          {isFirst
                            ? award.medal1
                            : isSecond
                              ? award.medal2
                              : award.medal3}
                        </span>
                        <h2 className="mt-2 text-lg font-black text-[#4E1313] truncate">
                          {entry.fullName}
                        </h2>
                        {entry.employeeCode && (
                          <p className="text-xs font-bold text-[#4E1313]/70">
                            {entry.employeeCode}
                          </p>
                        )}
                      </div>

                      {/* Highlighted Winning Metric Pill for Duration / Sessions Awards */}
                      {sortBy !== 'score' && (
                        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#4E1313] px-4 py-1 text-sm font-black text-[#FFA928] tabular-nums shadow-xs">
                          {sortBy === 'duration' ? (
                            <>
                              <Clock className="h-3.5 w-3.5" />
                              {formatHours(entry.totalDurationMinutes)}
                            </>
                          ) : (
                            <>
                              <Layers className="h-3.5 w-3.5" />
                              {entry.approvedSessions} phiên hợp lệ
                            </>
                          )}
                        </div>
                      )}

                      <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#FFF9F0] p-2.5 border border-[#4E1313]/10">
                        <div>
                          <p className="text-[10px] font-bold text-[#4E1313]/60">
                            {sortBy === 'duration' ? 'Tổng giờ' : 'Phiên'}
                          </p>
                          <p className="text-sm font-black text-[#4E1313] tabular-nums">
                            {sortBy === 'duration'
                              ? formatHours(entry.totalDurationMinutes)
                              : entry.approvedSessions}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold text-[#4E1313]/60">
                            {sortBy === 'duration' ? 'Phiên' : 'Thời lượng'}
                          </p>
                          <p className="text-sm font-black text-[#4E1313] tabular-nums">
                            {sortBy === 'duration'
                              ? `${entry.approvedSessions} phiên`
                              : formatHours(entry.totalDurationMinutes)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold text-[#4E1313]/60">
                            Lượt xem
                          </p>
                          <p className="text-sm font-black text-[#4E1313] tabular-nums">
                            {formatNumber(entry.totalViews)}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </section>
            )}

            {/* Detailed Table (Desktop) + Pop Cards (Mobile) */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-black text-[#4E1313]">
                  Bảng xếp hạng — {award.label} ({entries.length} thí sinh)
                </h2>
                <span className="text-xs font-semibold text-[#4E1313]/60 hidden sm:inline">
                  {award.formula}
                </span>
              </div>

              <div className="hidden md:block">
                <DataTable
                  columns={columns}
                  data={entries}
                  getRowId={(r) => r.userId}
                  rowTestIdPrefix="leaderboard-row"
                  className="pop-card"
                />
              </div>

              <div className="space-y-3 md:hidden">
                {entries.map((entry) => (
                  <div
                    key={entry.userId}
                    className="pop-card rounded-2xl p-4 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[#FFA928] text-xs font-black text-[#4E1313] tabular-nums">
                        #{entry.rank}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-black text-[#4E1313] leading-snug">
                          {entry.fullName}
                        </p>
                        <p className="text-[11px] font-semibold text-[#4E1313]/65">
                          {entry.approvedSessions} phiên •{' '}
                          {formatHours(entry.totalDurationMinutes)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 space-y-0.5">
                      {sortBy === 'duration' ? (
                        <p className="text-sm font-black text-[#4E1313] tabular-nums flex items-center justify-end gap-1">
                          <Clock className="h-3.5 w-3.5 text-sky-600" />
                          {formatHours(entry.totalDurationMinutes)}
                        </p>
                      ) : sortBy === 'sessions' ? (
                        <p className="text-sm font-black text-[#4E1313] tabular-nums flex items-center justify-end gap-1">
                          <Layers className="h-3.5 w-3.5 text-pink-600" />
                          {entry.approvedSessions} phiên
                        </p>
                      ) : (
                        <p className="text-sm font-black text-[#4E1313] tabular-nums flex items-center justify-end gap-1">
                          <Eye className="h-3.5 w-3.5 text-[#4E1313]/60" />
                          {formatNumber(entry.totalViews)}
                        </p>
                      )}
                      <p className="text-xs font-extrabold text-[#4E1313]/75 tabular-nums flex items-center justify-end gap-1">
                        <Heart className="h-3 w-3 text-rose-500" />
                        {formatNumber(entry.totalInteractions)}
                        <Flame className="h-3 w-3 ml-1 text-[#FFA928]" />
                        {formatNumber(entry.score)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
}
