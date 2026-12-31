'use client';

import { motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Flame,
  ShieldCheck,
  Sparkles,
  Trophy,
  UploadCloud,
} from 'lucide-react';
import Link from 'next/link';
import { AppShell } from '@/components/app-shell';
import { useLeaderboardQuery } from '@/hooks/queries/use-leaderboard';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/format';
import { summarizeLeaderboardTotals } from '@/utils/leaderboard';

export default function HomePage() {
  const { user } = useAuth();
  const { data: topLeaders } = useLeaderboardQuery({ period: 'all' });

  const previewLeaders = (topLeaders ?? []).slice(0, 3);
  const { totalViews, totalSessions } = summarizeLeaderboardTotals(
    topLeaders ?? [],
  );

  return (
    <AppShell>
      <div className="space-y-6 sm:space-y-8">
        {/* WUFFI-INSPIRED PLAYFUL POP HERO GRID */}
        <section className="grid gap-4 lg:grid-cols-12">
          {/* Left Main Marigold Poster Banner */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="lg:col-span-8 pop-card-marigold relative overflow-hidden rounded-2xl sm:rounded-[28px] p-5 sm:p-9 flex flex-col justify-between min-h-[300px] sm:min-h-[320px]"
          >
            {/* Playful top sticker pills */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#9CE2EB] px-3.5 py-1 text-xs font-black uppercase tracking-wider text-[#4E1313]">
                <Sparkles className="h-3.5 w-3.5" />
                AI Chấm Điểm 24/7
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF9EC9] px-3.5 py-1 text-xs font-black uppercase tracking-wider text-[#4E1313]">
                Facebook • TikTok
              </span>
            </div>

            {/* Oversized Chunky Editorial Display Title (Wuffi Poster Style) */}
            <div className="my-4 sm:my-5 space-y-3">
              <h1 className="text-3xl sm:text-6xl font-black uppercase tracking-tight text-[#4E1313] leading-[1.02] sm:leading-[0.98]">
                BÙNG NỔ{' '}
                <span className="inline-block rounded-xl sm:rounded-2xl bg-[#FFF9F0] px-2.5 sm:px-3 py-0.5 text-[#4E1313] shadow-xs">
                  LIVE
                </span>{' '}
                RINH QUÀ LỚN!
              </h1>
              <p className="max-w-xl text-sm sm:text-base font-semibold text-[#4E1313]/85 leading-relaxed">
                Chụp màn hình ngay trên điện thoại, tải lên 02 ảnh minh chứng trong 30 giây. AI hỗ trợ đọc thời lượng, lượt xem, tương tác để Ban Tổ Chức duyệt và cập nhật bảng vàng nhanh chóng!
              </p>
            </div>

            {/* Action Buttons (Full-Width Thumb Targets on Mobile) */}
            <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3">
              <Link
                href={user ? '/submit' : '/register'}
                className="inline-flex min-h-[48px] sm:min-h-[50px] items-center justify-center gap-2 rounded-xl sm:rounded-full bg-[#4E1313] px-6 text-sm font-black text-[#FFF9F0] shadow-md hover:bg-[#6A1B1B] active:scale-[0.98] transition-all"
              >
                <UploadCloud className="h-4 w-4 text-[#FFA928]" />
                {user ? 'Nộp bài LIVE ngay' : 'Đăng ký tham gia'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/leaderboard"
                className="inline-flex min-h-[48px] sm:min-h-[50px] items-center justify-center gap-2 rounded-xl sm:rounded-full bg-[#FFF9F0] px-5 text-sm font-black text-[#4E1313] border-2 border-[#4E1313]/15 hover:bg-white active:scale-[0.98] transition-all"
              >
                <Trophy className="h-4 w-4 text-[#FFA928]" />
                Bảng xếp hạng
              </Link>
            </div>
          </motion.div>

          {/* Right Stacked Expressive Bento Tiles (Pink + Espresso + Aqua) */}
          <div className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 gap-4">
            {/* Espresso Poster Block with Floating Sticker Pills (like HAPPY PETS / WUFFI.COM) */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.08 }}
              className="col-span-2 lg:col-span-1 pop-card-espresso rounded-2xl sm:rounded-[26px] p-5 sm:p-6 flex flex-col justify-between gap-4"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFA928] px-3 py-1 text-[11px] font-black text-[#4E1313]">
                  <Flame className="h-3.5 w-3.5" />
                  ĐANG DIỄN RA
                </span>
                <span className="rounded-full bg-[#FF9EC9] px-3 py-1 text-[11px] font-black text-[#4E1313]">
                  UTC+7
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#FFF9F0]/10 p-3.5">
                  <p className="text-2xl sm:text-3xl font-black text-[#FFA928] tabular-nums leading-none">
                    {formatNumber(totalViews)}
                  </p>
                  <p className="mt-1.5 text-[11px] font-bold text-[#FFF9F0]/80">
                    Tổng lượt xem
                  </p>
                </div>
                <div className="rounded-2xl bg-[#FFF9F0]/10 p-3.5">
                  <p className="text-2xl sm:text-3xl font-black text-[#9CE2EB] tabular-nums leading-none">
                    {formatNumber(totalSessions)}
                  </p>
                  <p className="mt-1.5 text-[11px] font-bold text-[#FFF9F0]/80">
                    Phiên hợp lệ
                  </p>
                </div>
              </div>
            </motion.div>

            {/* Twin Mini Pop Tiles (Pink + Aqua) */}
            <div className="col-span-2 lg:col-span-1 grid grid-cols-2 gap-4">
              <div className="pop-card-pink rounded-2xl sm:rounded-[24px] p-4 flex flex-col justify-between min-h-[116px]">
                <div className="flex items-center justify-between">
                  <Clock className="h-5 w-5 text-[#4E1313]" />
                  <span className="rounded-full bg-[#FFF9F0] px-2.5 py-0.5 text-[11px] font-black text-[#4E1313] tabular-nums">
                    3/ngày
                  </span>
                </div>
                <div>
                  <p className="text-2xl font-black text-[#4E1313] leading-none tabular-nums">
                    ≥ 90p
                  </p>
                  <p className="mt-1 text-[11px] font-bold text-[#4E1313]/80">
                    Mỗi phiên LIVE
                  </p>
                </div>
              </div>

              <div className="pop-card-aqua rounded-2xl sm:rounded-[24px] p-4 flex flex-col justify-between min-h-[116px]">
                <div className="flex items-center justify-between">
                  <ShieldCheck className="h-5 w-5 text-[#4E1313]" />
                  <span className="rounded-full bg-[#FFF9F0] px-2.5 py-0.5 text-[11px] font-black text-[#4E1313] tabular-nums">
                    24h
                  </span>
                </div>
                <div>
                  <p className="text-2xl font-black text-[#4E1313] leading-none">
                    02 Ảnh
                  </p>
                  <p className="mt-1 text-[11px] font-bold text-[#4E1313]/80">
                    AI hỗ trợ đọc số
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3 Playful Step Cards */}
        <section className="grid gap-4 sm:grid-cols-3">
          <div className="pop-card rounded-2xl sm:rounded-[24px] p-5 space-y-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-[#FFA928] text-sm font-black text-[#4E1313]">
              01
            </span>
            <h2 className="text-base font-black text-[#4E1313]">
              Bước 1: Nộp link LIVE
            </h2>
            <p className="text-xs font-medium text-[#4E1313]/75 leading-relaxed">
              Mỗi phiên LIVE bắt đầu bằng việc nộp link TikTok / Facebook ngay khi lên sóng để ghi nhận phiên thi.
            </p>
          </div>

          <div className="pop-card rounded-2xl sm:rounded-[24px] p-5 space-y-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-[#FF9EC9] text-sm font-black text-[#4E1313]">
              02
            </span>
            <h2 className="text-base font-black text-[#4E1313]">
              Bước 2: Nộp 02 ảnh minh chứng
            </h2>
            <p className="text-xs font-medium text-[#4E1313]/75 leading-relaxed">
              Sau phiên LIVE (≥ <strong>90 phút</strong>), nộp 1 ảnh có <strong>content / #hashtag</strong> và 1 ảnh tổng kết trong vòng <strong>24 giờ</strong>.
            </p>
          </div>

          <div className="pop-card rounded-2xl sm:rounded-[24px] p-5 space-y-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-[#9CE2EB] text-sm font-black text-[#4E1313]">
              03
            </span>
            <h2 className="text-base font-black text-[#4E1313]">
              Đủ 3 phiên (6 phần)/ngày
            </h2>
            <p className="text-xs font-medium text-[#4E1313]/75 leading-relaxed">
              Hoàn thành tối đa <strong>3 phiên × 2 bước = 6 phần/ngày</strong> để Ban Tổ Chức duyệt và cộng điểm lên bảng vàng.
            </p>
          </div>
        </section>

        {/* Top Leaders Showcase */}
        {previewLeaders.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-black uppercase tracking-tight text-[#4E1313] flex items-center gap-2">
                <Trophy className="h-5 w-5 shrink-0 text-[#FFA928]" />
                Top Dẫn đầu Cuộc thi
              </h2>
              <Link
                href="/leaderboard"
                className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-full bg-[#FFF9F0] border-2 border-[#4E1313]/15 px-3.5 py-1.5 text-xs font-black text-[#4E1313] hover:bg-[#FFA928]/25 transition-colors"
              >
                Xem tất cả <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div
              className={cn(
                'grid gap-4',
                previewLeaders.length === 1
                  ? 'grid-cols-1 max-w-md'
                  : previewLeaders.length === 2
                    ? 'sm:grid-cols-2'
                    : 'sm:grid-cols-3',
              )}
            >
              {previewLeaders.map((entry) => (
                <div
                  key={entry.userId}
                  className="pop-card rounded-2xl sm:rounded-[24px] p-5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={cn(
                        'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl font-black text-sm tabular-nums',
                        entry.rank === 1
                          ? 'bg-[#FFA928] text-[#4E1313]'
                          : entry.rank === 2
                            ? 'bg-[#FF9EC9] text-[#4E1313]'
                            : 'bg-[#9CE2EB] text-[#4E1313]',
                      )}
                    >
                      #{entry.rank}
                    </div>
                    <div className="min-w-0">
                      <p className="font-black text-[#4E1313] truncate">
                        {entry.fullName}
                      </p>
                      <p className="text-xs font-semibold text-[#4E1313]/65 flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        {entry.approvedSessions} phiên hợp lệ
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-lg font-black text-[#4E1313] tabular-nums">
                      {formatNumber(entry.totalViews)}
                    </p>
                    <p className="text-[11px] font-bold text-[#4E1313]/60">
                      lượt xem
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
