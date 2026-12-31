'use client';

import {
  Banknote,
  Clock,
  ExternalLink,
  Eye,
  Heart,
  History,
  UploadCloud,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  DEFAULT_REWARD_PER_SESSION_VND,
  SubmissionDto,
  SubmissionStatus,
} from 'shared';
import { AppShell } from '@/components/app-shell';
import { MySubmissionsSkeleton } from '@/components/features/page-skeletons';
import { PlatformBadge, StatusBadge } from '@/components/status-badge';
import { EmptyState } from '@/components/ui/empty-state';
import { Modal } from '@/components/ui/modal';
import { ProofImage } from '@/components/ui/proof-image';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { usePublicContestConfigQuery } from '@/hooks/queries/use-leaderboard';
import { useMySubmissionsQuery } from '@/hooks/queries/use-submissions';
import { useAuth } from '@/lib/auth-context';
import { resolveAssetUrl } from '@/services/http-client';
import { buildLoginRedirectUrl } from '@/utils/auth-redirect';
import { cn } from '@/utils/cn';
import { formatVnDateTime } from '@/utils/date';
import { formatDuration, formatNumber, formatVnd } from '@/utils/format';
import { getSafeExternalUrl } from '@/utils/url';

export default function MySubmissionsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selected, setSelected] = useState<SubmissionDto | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace(buildLoginRedirectUrl('/my-submissions'));
    }
  }, [authLoading, user, router]);

  const { data, isLoading, isPlaceholderData } = useMySubmissionsQuery(
    statusFilter === 'ALL' ? undefined : (statusFilter as SubmissionStatus),
    !!user,
  );
  const { data: allMySubs } = useMySubmissionsQuery(undefined, !!user);
  const { data: publicConfig } = usePublicContestConfigQuery();

  if (authLoading || !user) {
    return (
      <AppShell>
        <MySubmissionsSkeleton />
      </AppShell>
    );
  }

  const items = data?.items ?? [];
  const rewardPerSession =
    publicConfig?.rewardPerSessionVnd ?? DEFAULT_REWARD_PER_SESSION_VND;
  const approvedTotal = (allMySubs?.items ?? items).filter(
    (s) => s.status === SubmissionStatus.APPROVED,
  ).length;
  const estimatedTotalReward = approvedTotal * rewardPerSession;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-[#4E1313] flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#9CE2EB] text-[#4E1313]">
                <History className="h-5 w-5" />
              </span>
              Lịch sử nộp bài
            </h1>
            <p className="text-sm font-semibold text-[#4E1313]/70 mt-1 tabular-nums">
              Hôm nay:{' '}
              <strong>
                {data?.completedStepsToday ?? (data?.todayCount ?? 0) * 2} /{' '}
                {data?.totalStepsPerDay ?? (data?.maxPerDay ?? 3) * 2} phần
              </strong>{' '}
              ({data?.todayCount ?? 0}/{data?.maxPerDay ?? 3} phiên hoàn tất)
            </p>
          </div>
          <Link
            href="/submit"
            className="inline-flex h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-xl sm:rounded-full bg-[#4E1313] px-5 text-sm font-black text-[#FFF9F0] shadow-sm hover:bg-[#6A1B1B] active:scale-[0.98] transition-all"
          >
            <UploadCloud className="h-4 w-4 text-[#FFA928]" />
            Nộp phiên mới
          </Link>
        </div>

        {/* Personal Reward Payout Summary Banner */}
        {rewardPerSession > 0 && (
          <div className="pop-card-marigold rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#4E1313] text-[#FFA928]">
                <Banknote className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-black uppercase tracking-wider text-[#4E1313]/75">
                  Tiền thưởng phiên tạm tính
                </p>
                <p className="text-xl sm:text-2xl font-black text-[#4E1313] tabular-nums leading-tight">
                  {formatVnd(estimatedTotalReward)}
                </p>
              </div>
            </div>
            <p className="text-xs font-bold text-[#4E1313]/85 tabular-nums">
              {approvedTotal} phiên hợp lệ × {formatVnd(rewardPerSession)}/phiên
            </p>
          </div>
        )}

        {/* Playful Filter Tabs (Single-Row Smooth Scroll on Mobile) */}
        <Tabs value={statusFilter} onValueChange={setStatusFilter}>
          <TabsList className="flex w-full overflow-x-auto sm:w-auto sm:inline-flex border-2 border-[#4E1313]/10 bg-white">
            <TabsTrigger
              value="ALL"
              indicatorClassName="bg-[#4E1313] shadow-xs"
              className="shrink-0 whitespace-nowrap min-h-[40px] px-3.5 text-[#4E1313]/70 hover:text-[#4E1313] data-[state=active]:text-[#FFA928]"
            >
              Tất cả
            </TabsTrigger>
            <TabsTrigger
              value={SubmissionStatus.LINK_SUBMITTED}
              indicatorClassName="bg-[#4E1313] shadow-xs"
              className="shrink-0 whitespace-nowrap min-h-[40px] px-3.5 text-[#4E1313]/70 hover:text-[#4E1313] data-[state=active]:text-[#9CE2EB]"
            >
              Chờ nộp ảnh
            </TabsTrigger>
            <TabsTrigger
              value={SubmissionStatus.APPROVED}
              indicatorClassName="bg-[#4E1313] shadow-xs"
              className="shrink-0 whitespace-nowrap min-h-[40px] px-3.5 text-[#4E1313]/70 hover:text-[#4E1313] data-[state=active]:text-[#FFA928]"
            >
              Hợp lệ
            </TabsTrigger>
            <TabsTrigger
              value={SubmissionStatus.NEEDS_REVIEW}
              indicatorClassName="bg-[#4E1313] shadow-xs"
              className="shrink-0 whitespace-nowrap min-h-[40px] px-3.5 text-[#4E1313]/70 hover:text-[#4E1313] data-[state=active]:text-[#FFA928]"
            >
              Chờ duyệt
            </TabsTrigger>
            <TabsTrigger
              value={SubmissionStatus.REJECTED}
              indicatorClassName="bg-[#4E1313] shadow-xs"
              className="shrink-0 whitespace-nowrap min-h-[40px] px-3.5 text-[#4E1313]/70 hover:text-[#4E1313] data-[state=active]:text-[#FFA928]"
            >
              Từ chối
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {isLoading ? (
          <MySubmissionsSkeleton />
        ) : items.length === 0 ? (
          <EmptyState
            className="pop-card"
            icon={<History className="h-6 w-6 text-[#4E1313]" />}
            title="Chưa có bài nộp nào trong mục này."
            description="Bắt đầu nộp ảnh minh chứng phiên LIVE để AI chấm tự động và lên bảng xếp hạng."
            action={
              <Link
                href="/submit"
                className="inline-flex h-11 items-center gap-2 rounded-xl sm:rounded-full bg-[#FFA928] px-5 text-sm font-black text-[#4E1313] hover:bg-[#F59A14] transition-colors"
              >
                <UploadCloud className="h-4 w-4" />
                Nộp phiên LIVE đầu tiên
              </Link>
            }
          />
        ) : (
          <div
            className={cn(
              'grid gap-4 sm:grid-cols-2 transition-opacity duration-200',
              isPlaceholderData && 'opacity-70',
            )}
          >
            {items.map((sub) => (
              <div
                key={sub.id}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest('a')) return;
                  setSelected(sub);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelected(sub);
                  }
                }}
                className="pop-card w-full text-left cursor-pointer rounded-2xl sm:rounded-[24px] p-4 sm:p-5 space-y-3 transition-all hover:-translate-y-0.5 hover:shadow-md active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4E1313]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <PlatformBadge platform={sub.platform} />
                    {sub.sessionSlot && (
                      <span className="rounded-full bg-[#4E1313]/10 px-2.5 py-0.5 text-[11px] font-black text-[#4E1313] whitespace-nowrap">
                        Phiên {sub.sessionSlot}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {sub.status === SubmissionStatus.APPROVED &&
                      rewardPerSession > 0 && (
                        <span className="rounded-full bg-emerald-100 border border-emerald-200 px-2 py-0.5 text-[10.5px] font-black text-emerald-800 tabular-nums whitespace-nowrap">
                          +{formatVnd(rewardPerSession)}
                        </span>
                      )}
                    <StatusBadge status={sub.status} />
                  </div>
                </div>

                <p className="text-xs font-semibold text-[#4E1313]/60 tabular-nums">
                  {sub.status === SubmissionStatus.LINK_SUBMITTED
                    ? `Đã nộp link (B1) lúc: ${formatVnDateTime(sub.linkSubmittedAt ?? sub.submittedAt)}`
                    : `Nộp lúc: ${formatVnDateTime(sub.proofSubmittedAt ?? sub.submittedAt)}`}
                </p>

                {sub.status === SubmissionStatus.LINK_SUBMITTED ? (
                  <div className="rounded-2xl bg-[#9CE2EB]/25 border border-[#4E1313]/10 p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-black text-[#4E1313]">
                        Đã xong Bước 1 (Nộp link LIVE)
                      </p>
                      <p className="text-[11px] font-medium text-[#4E1313]/70 truncate mt-0.5">
                        {sub.channelUrl}
                      </p>
                    </div>
                    <Link
                      href={`/submit${sub.sessionSlot ? `?slot=${sub.sessionSlot}` : ''}`}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl sm:rounded-full bg-[#4E1313] px-3.5 text-xs font-black text-[#FFA928] hover:bg-[#6A1B1B] transition-colors"
                    >
                      <UploadCloud className="h-3.5 w-3.5" />
                      Nộp 2 ảnh (B2)
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#FFF9F0] border border-[#4E1313]/10 p-3 text-center">
                    <div>
                      <p className="text-[11px] font-bold text-[#4E1313]/60">Thời lượng</p>
                      <p className="text-sm font-black text-[#4E1313] tabular-nums">
                        {sub.durationMinutes} phút
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-bold text-[#4E1313]/60">Lượt xem</p>
                      <p className="text-sm font-black text-[#4E1313] tabular-nums">
                        {formatNumber(sub.viewsCount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-bold text-[#4E1313]/60">Tương tác</p>
                      <p className="text-sm font-black text-[#4E1313] tabular-nums">
                        {formatNumber(sub.interactionsCount)}
                      </p>
                    </div>
                  </div>
                )}

                {sub.rejectionReason ? (
                  <p className="text-xs font-bold text-rose-700 line-clamp-2">
                    Ghi chú: {sub.rejectionReason}
                  </p>
                ) : sub.status === SubmissionStatus.NEEDS_REVIEW ? (
                  <p className="text-xs font-bold text-amber-800">
                    Đang chờ Ban Tổ Chức kiểm duyệt &amp; cập nhật điểm.
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Submission Detail Modal */}
      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title="Chi tiết minh chứng phiên LIVE"
        maxWidthClass="max-w-2xl"
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <PlatformBadge platform={selected.platform} />
                <StatusBadge status={selected.status} />
              </div>
              {getSafeExternalUrl(selected.channelUrl) && (
                <a
                  href={getSafeExternalUrl(selected.channelUrl)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-black text-[#4E1313] hover:underline"
                >
                  Mở link kênh <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>

            {selected.rejectionReason ? (
              <div className="rounded-2xl border-2 border-[#FFA928] bg-[#FFA928]/15 p-3 text-sm font-semibold text-[#4E1313]">
                <strong>Lý do / Ghi chú: </strong>
                {selected.rejectionReason}
              </div>
            ) : selected.status === SubmissionStatus.NEEDS_REVIEW ? (
              <div className="rounded-2xl border-2 border-[#FFA928] bg-[#FFA928]/15 p-3 text-sm font-semibold text-[#4E1313]">
                Bài nộp đã được hệ thống tiếp nhận và đang chờ Ban Tổ Chức kiểm duyệt thủ công.
              </div>
            ) : null}

            {selected.status === SubmissionStatus.LINK_SUBMITTED ? (
              <div className="rounded-2xl border-2 border-[#9CE2EB] bg-[#9CE2EB]/20 p-4 space-y-3 text-sm text-[#4E1313]">
                <p className="font-black">
                  Đã hoàn tất Bước 1 (Nộp link LIVE) — Đang chờ nộp 02 ảnh minh chứng!
                </p>
                <p className="text-xs font-semibold text-[#4E1313]/75">
                  Sau khi kết thúc phiên LIVE, hãy bấm nút bên dưới để tải lên 02 ảnh hoàn tất Bước 2.
                </p>
                <Link
                  href={`/submit${selected.sessionSlot ? `?slot=${selected.sessionSlot}` : ''}`}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-[#4E1313] px-5 text-xs font-black text-[#FFA928] hover:bg-[#6A1B1B] transition-colors"
                >
                  <UploadCloud className="h-4 w-4" />
                  Tiếp tục nộp 02 ảnh (Bước 2)
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
                <div className="space-y-1.5">
                  <p className="text-[11px] sm:text-xs font-black text-[#4E1313]">
                    Ảnh 1: Đang LIVE
                  </p>
                  <ProofImage
                    src={resolveAssetUrl(selected.inLiveImageUrl)}
                    alt="Ảnh đang LIVE"
                    className="h-40 sm:h-56 w-full rounded-2xl border border-slate-200 bg-[#141918] object-contain"
                  />
                </div>
                <div className="space-y-1.5">
                  <p className="text-[11px] sm:text-xs font-black text-[#4E1313]">
                    Ảnh 2: Tổng kết
                  </p>
                  <ProofImage
                    src={resolveAssetUrl(selected.summaryImageUrl)}
                    alt="Ảnh báo cáo tổng kết"
                    className="h-40 sm:h-56 w-full rounded-2xl border border-slate-200 bg-[#141918] object-contain"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2 sm:gap-3 text-sm">
              <div className="rounded-2xl bg-[#FFF9F0] p-2.5 sm:p-3 border border-[#4E1313]/10">
                <p className="text-[11px] sm:text-xs font-bold text-[#4E1313]/60 flex items-center gap-1 whitespace-nowrap">
                  <Clock className="h-3.5 w-3.5 shrink-0" /> Thời lượng
                </p>
                <p className="font-black text-[#4E1313] mt-0.5 tabular-nums text-xs sm:text-sm">
                  {formatDuration(selected.durationMinutes)}
                </p>
              </div>
              <div className="rounded-2xl bg-[#9CE2EB]/30 p-2.5 sm:p-3 border border-[#4E1313]/10">
                <p className="text-[11px] sm:text-xs font-bold text-[#4E1313]/60 flex items-center gap-1 whitespace-nowrap">
                  <Eye className="h-3.5 w-3.5 shrink-0" /> Lượt xem
                </p>
                <p className="font-black text-[#4E1313] mt-0.5 tabular-nums text-xs sm:text-sm">
                  {formatNumber(selected.viewsCount)}
                </p>
              </div>
              <div className="rounded-2xl bg-[#FF9EC9]/30 p-2.5 sm:p-3 border border-[#4E1313]/10">
                <p className="text-[11px] sm:text-xs font-bold text-[#4E1313]/60 flex items-center gap-1 whitespace-nowrap">
                  <Heart className="h-3.5 w-3.5 shrink-0" /> Tương tác
                </p>
                <p className="font-black text-[#4E1313] mt-0.5 tabular-nums text-xs sm:text-sm">
                  {formatNumber(selected.interactionsCount)}
                </p>
              </div>
            </div>

            <div className="text-xs font-medium text-slate-500 space-y-1 border-t border-slate-200 pt-3 tabular-nums">
              <p>Thời điểm nộp: {formatVnDateTime(selected.submittedAt)}</p>
              <p>Kết thúc LIVE: {formatVnDateTime(selected.liveEndedAt)}</p>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
