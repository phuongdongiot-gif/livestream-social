'use client';

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Globe,
  History,
  Loader2,
  Sparkles,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import React, { Suspense, useEffect, useMemo, useState } from 'react';
import {
  LinkVerificationResultDto,
  QUICK_REJECTION_REASONS,
  SubmissionDto,
  SubmissionStatus,
} from 'shared';
import { toast } from 'sonner';
import { AdminShell } from '@/components/admin-shell';
import { AdminReviewSkeleton } from '@/components/features/page-skeletons';
import { PlatformBadge, StatusBadge } from '@/components/status-badge';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  GlassCard,
} from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Label, Textarea } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { ProofImage } from '@/components/ui/proof-image';
import {
  useAdminReviewMutation,
  useAdminReviewQueueQuery,
  useAdminSubmissionDetailQuery,
  useAnalyzeSubmissionAiMutation,
  useVerifySubmissionLinkMutation,
} from '@/hooks/queries/use-admin';
import { resolveAssetUrl } from '@/services/http-client';
import { cn } from '@/utils/cn';
import { formatVnDateTime } from '@/utils/date';
import { ApiError } from '@/utils/error';
import {
  extractAiNotes,
  getAuditActionLabel,
  getAuditActorDisplay,
  getSubmissionStatusLabel,
  isHealthyAiSubmission,
} from '@/utils/submission';
import { getSafeExternalUrl } from '@/utils/url';

function AdminReviewContent() {
  const searchParams = useSearchParams();
  const requestedId = searchParams.get('id');

  const [selectedId, setSelectedId] = useState<string | null>(requestedId);
  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    label: string;
  } | null>(null);

  const [durationMinutes, setDurationMinutes] = useState<number>(0);
  const [viewsCount, setViewsCount] = useState<number>(0);
  const [interactionsCount, setInteractionsCount] = useState<number>(0);
  const [rejectionReason, setRejectionReason] = useState('');
  const [note, setNote] = useState('');
  const [linkCheckResult, setLinkCheckResult] =
    useState<LinkVerificationResultDto | null>(null);

  const { data: queueData, isLoading: queueLoading } = useAdminReviewQueueQuery();
  const { data: requestedSub } = useAdminSubmissionDetailQuery(requestedId);
  const reviewMutation = useAdminReviewMutation();
  const verifyLinkMutation = useVerifySubmissionLinkMutation();
  const analyzeAiMutation = useAnalyzeSubmissionAiMutation();

  const queueItems = useMemo(() => queueData?.items ?? [], [queueData?.items]);

  useEffect(() => {
    if (requestedId) {
      setSelectedId(requestedId);
    } else if (!selectedId && queueItems.length > 0) {
      setSelectedId(queueItems[0].id);
    } else if (
      selectedId &&
      !requestedId &&
      queueItems.length > 0 &&
      !queueItems.some((item) => item.id === selectedId)
    ) {
      setSelectedId(queueItems[0].id);
    }
  }, [requestedId, queueItems, selectedId]);

  const activeSubmission: SubmissionDto | null =
    queueItems.find((item) => item.id === selectedId) ||
    (requestedSub && requestedSub.id === selectedId ? requestedSub : null) ||
    queueItems[0] ||
    null;

  useEffect(() => {
    if (!activeSubmission) return;
    setDurationMinutes(activeSubmission.durationMinutes);
    setViewsCount(activeSubmission.viewsCount);
    setInteractionsCount(activeSubmission.interactionsCount);
    setRejectionReason(activeSubmission.rejectionReason ?? '');
    setNote('');
    setLinkCheckResult(null);
  }, [activeSubmission]);

  const handleVerifyLink = async () => {
    if (!activeSubmission) return;
    try {
      const res = await verifyLinkMutation.mutateAsync(activeSubmission.id);
      setLinkCheckResult(res);
      if (!res.matchesDeclaredPlatform) {
        toast.warning(res.note);
      } else {
        toast.success('Đã kiểm tra đường dẫn phiên LIVE!');
      }
    } catch (error) {
      const msg =
        error instanceof ApiError
          ? error.message
          : 'Không thể kiểm tra đường dẫn LIVE.';
      toast.error(msg);
    }
  };

  const handleAnalyzeWithAi = async () => {
    if (!activeSubmission) return;
    try {
      const updated = await analyzeAiMutation.mutateAsync(activeSubmission.id);
      setDurationMinutes(updated.durationMinutes);
      setViewsCount(updated.viewsCount);
      setInteractionsCount(updated.interactionsCount);
      toast.success(
        `AI đã đọc xong: ${updated.durationMinutes} phút • ${updated.viewsCount.toLocaleString('vi-VN')} lượt xem • ${updated.interactionsCount.toLocaleString('vi-VN')} tương tác!`,
      );
    } catch (error) {
      const msg =
        error instanceof ApiError
          ? error.message
          : 'Không thể chạy AI Vision đọc bài nộp này.';
      toast.error(msg);
    }
  };

  const handleDecision = async (
    decision: SubmissionStatus.APPROVED | SubmissionStatus.REJECTED,
  ) => {
    if (!activeSubmission) return;
    if (
      decision === SubmissionStatus.REJECTED &&
      !rejectionReason.trim()
    ) {
      toast.error('Vui lòng chọn hoặc nhập lý do từ chối.');
      return;
    }

    try {
      await reviewMutation.mutateAsync({
        id: activeSubmission.id,
        payload: {
          status: decision,
          durationMinutes: Number(durationMinutes),
          viewsCount: Number(viewsCount),
          interactionsCount: Number(interactionsCount),
          rejectionReason:
            decision === SubmissionStatus.REJECTED
              ? rejectionReason.trim()
              : null,
          note: note.trim() || undefined,
        },
      });

      toast.success(
        decision === SubmissionStatus.APPROVED
          ? 'Đã duyệt bài nộp thành Hợp lệ!'
          : 'Đã từ chối bài nộp.',
      );
    } catch (error) {
      const msg =
        error instanceof ApiError
          ? error.message
          : 'Không thể lưu quyết định duyệt';
      toast.error(msg);
    }
  };

  const aiNotes = extractAiNotes(activeSubmission);
  const isHealthyAi = isHealthyAiSubmission(activeSubmission);

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-950">
              Hậu kiểm bài nộp
            </h1>
            <p className="text-sm text-slate-600 tabular-nums">
              Đang có <strong>{queueItems.length}</strong> bài chờ duyệt thủ công.
            </p>
          </div>
          <Link
            href="/admin/submissions"
            className={buttonVariants({ variant: 'glass', size: 'sm' })}
          >
            Xem tất cả bài nộp
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Queue Strip */}
        {queueItems.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {queueItems.map((item) => {
              const active = activeSubmission?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`review-queue-item-${item.id}`}
                  onClick={() => setSelectedId(item.id)}
                  className={cn(
                    'shrink-0 rounded-2xl border px-4 py-2.5 text-left transition-all',
                    active
                      ? 'border-[#171C1B] bg-white shadow-sm ring-2 ring-[#F05A28]/25'
                      : 'border-white/75 bg-white/60 hover:bg-white/85',
                  )}
                >
                  <p className="text-xs font-bold text-slate-950">
                    {item.user?.fullName || 'Thí sinh'}
                  </p>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    {item.platform} • AI {Math.round(item.aiConfidence * 100)}%
                  </p>
                </button>
              );
            })}
          </div>
        )}

        {queueLoading ? (
          <AdminReviewSkeleton />
        ) : !activeSubmission ? (
          <EmptyState
            icon={<CheckCircle2 className="h-6 w-6 text-emerald-600" />}
            title="Hàng đợi hậu kiểm đã trống!"
            description="Tất cả bài nộp cần kiểm tra thủ công đã được xử lý xong."
            action={
              <Link
                href="/admin/submissions"
                className={buttonVariants({ variant: 'default' })}
              >
                Xem tất cả bài nộp
                <ArrowRight className="h-4 w-4" />
              </Link>
            }
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-12 items-start">
            {/* LEFT COLUMN: 2 Proof Images + AI Evaluation */}
            <div className="lg:col-span-7 space-y-5">
              <GlassCard
                variant="strong"
                className={
                  isHealthyAi
                    ? 'ring-1 ring-emerald-500/35'
                    : 'ring-1 ring-[#F05A28]/35'
                }
              >
                <CardContent className="p-5 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={cn(
                        'flex items-center gap-2 text-sm font-bold',
                        isHealthyAi ? 'text-emerald-900' : 'text-slate-950',
                      )}
                    >
                      {isHealthyAi ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-[#F05A28]" />
                      )}
                      {isHealthyAi
                        ? 'Đánh giá từ AI Vision — Đạt chuẩn'
                        : 'Cảnh báo & Đánh giá từ AI Vision'}
                    </span>
                    <StatusBadge status={activeSubmission.status} />
                  </div>

                  <div className="grid grid-cols-3 gap-2.5 text-center">
                    <div className="rounded-2xl bg-white/90 p-3 border border-slate-900/5">
                      <p className="text-[11px] text-slate-500">Độ tin cậy AI</p>
                      <p
                        className={cn(
                          'text-base font-extrabold tabular-nums',
                          activeSubmission.aiConfidence < 0.8
                            ? 'text-[#F05A28]'
                            : 'text-emerald-700',
                        )}
                      >
                        {Math.round(activeSubmission.aiConfidence * 100)}%
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white/90 p-3 border border-slate-900/5">
                      <p className="text-[11px] text-slate-500">Nghi ngờ chỉnh sửa</p>
                      <p
                        className={cn(
                          'text-base font-extrabold tabular-nums',
                          activeSubmission.tamperingScore > 0.6
                            ? 'text-[#F05A28]'
                            : 'text-slate-950',
                        )}
                      >
                        {Math.round(activeSubmission.tamperingScore * 100)}%
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white/90 p-3 border border-slate-900/5">
                      <p className="text-[11px] text-slate-500">Content / #Hashtag</p>
                      <p
                        className={cn(
                          'text-base font-extrabold',
                          activeSubmission.hasProjectBranding
                            ? 'text-emerald-700'
                            : 'text-[#F05A28]',
                        )}
                      >
                        {activeSubmission.hasProjectBranding ? 'Có' : 'Không thấy'}
                      </p>
                    </div>
                  </div>

                  {(() => {
                    const aiAuditNote = activeSubmission.auditLogs?.find(
                      (l) => l.action === 'AUTO_EVALUATED',
                    )?.note;
                    if (
                      !activeSubmission.rejectionReason &&
                      !aiNotes &&
                      !aiAuditNote
                    ) {
                      return null;
                    }
                    return (
                      <div className="text-xs text-slate-700 space-y-1">
                        {aiAuditNote && (
                          <p>
                            <strong>Gợi ý kiểm duyệt (nội bộ):</strong>{' '}
                            {aiAuditNote}
                          </p>
                        )}
                        {activeSubmission.rejectionReason && (
                          <p>
                            <strong>Lý do từ chối đã gửi thí sinh:</strong>{' '}
                            {activeSubmission.rejectionReason}
                          </p>
                        )}
                        {aiNotes && (
                          <p>
                            <strong>Nhận xét AI Vision:</strong> {aiNotes}
                          </p>
                        )}
                      </div>
                    );
                  })()}

                  {/* Option 1 Admin Fast-Review Tools: Verify Link (oEmbed) & On-Demand AI Read */}
                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-900/10 pt-3.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      data-testid="verify-link-btn"
                      disabled={verifyLinkMutation.isPending}
                      onClick={handleVerifyLink}
                      className="h-9 rounded-full bg-white text-xs font-bold text-slate-800 border-slate-200 hover:bg-slate-50"
                    >
                      {verifyLinkMutation.isPending ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Globe className="h-3.5 w-3.5 text-sky-600" />
                      )}
                      {verifyLinkMutation.isPending
                        ? 'Đang kiểm tra link...'
                        : 'Kiểm tra Link nhanh'}
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      data-testid="analyze-ai-btn"
                      disabled={
                        analyzeAiMutation.isPending ||
                        !activeSubmission.inLiveImageUrl ||
                        !activeSubmission.summaryImageUrl
                      }
                      onClick={handleAnalyzeWithAi}
                      className="h-9 rounded-full bg-[#111318] text-xs font-bold text-white border-[#111318] hover:bg-slate-800 hover:text-white"
                    >
                      {analyzeAiMutation.isPending ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                      )}
                      {analyzeAiMutation.isPending
                        ? 'AI đang đọc 2 ảnh...'
                        : 'Gọi AI đọc số bài này'}
                    </Button>
                  </div>

                  {/* Link Verification Inline Result Card */}
                  {linkCheckResult && (
                    <div
                      data-testid="verify-link-result"
                      className={cn(
                        'rounded-2xl border p-3.5 text-xs space-y-2',
                        !linkCheckResult.matchesDeclaredPlatform
                          ? 'border-rose-300 bg-rose-50/80 text-rose-950'
                          : linkCheckResult.isReachable
                            ? 'border-emerald-200 bg-emerald-50/75 text-emerald-950'
                            : 'border-amber-200 bg-amber-50/75 text-amber-950',
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold',
                              !linkCheckResult.matchesDeclaredPlatform
                                ? 'bg-rose-200 text-rose-900'
                                : linkCheckResult.isReachable
                                  ? 'bg-emerald-200/80 text-emerald-900'
                                  : 'bg-amber-200/80 text-amber-900',
                            )}
                          >
                            {!linkCheckResult.matchesDeclaredPlatform
                              ? 'Lệch nền tảng!'
                              : linkCheckResult.isReachable
                                ? `Link hoạt động (HTTP ${linkCheckResult.httpStatus ?? 200})`
                                : 'Đúng tên miền • Cần mở duyệt trực tiếp'}
                          </span>
                          {linkCheckResult.channelHandle && (
                            <span className="rounded-full bg-white/80 px-2.5 py-0.5 font-bold text-slate-800 border border-slate-200/70">
                              {linkCheckResult.channelHandle}
                            </span>
                          )}
                        </div>
                        {getSafeExternalUrl(linkCheckResult.url) && (
                          <a
                            href={getSafeExternalUrl(linkCheckResult.url)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-bold underline"
                          >
                            Mở link LIVE <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>

                      {(linkCheckResult.oembedAuthorName ||
                        linkCheckResult.oembedTitle) && (
                        <div className="flex items-center gap-3 rounded-xl bg-white/80 p-2.5 border border-slate-200/60">
                          {linkCheckResult.oembedThumbnailUrl && (
                            <img
                              src={linkCheckResult.oembedThumbnailUrl}
                              alt="Xem trước kênh"
                              className="h-12 w-12 shrink-0 rounded-lg object-cover border border-slate-200"
                            />
                          )}
                          <div className="min-w-0">
                            {linkCheckResult.oembedAuthorName && (
                              <p className="font-bold text-slate-900 truncate">
                                Kênh: {linkCheckResult.oembedAuthorName}
                              </p>
                            )}
                            {linkCheckResult.oembedTitle && (
                              <p className="text-[11px] text-slate-600 line-clamp-2">
                                {linkCheckResult.oembedTitle}
                              </p>
                            )}
                          </div>
                        </div>
                      )}

                      <p className="font-medium leading-relaxed">
                        {linkCheckResult.note}
                      </p>
                    </div>
                  )}
                </CardContent>
              </GlassCard>

              {/* Side-by-side Proof Images */}
              <div className="grid gap-4 sm:grid-cols-2">
                <GlassCard className="overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-900/10 px-4 py-3">
                    <span className="text-xs font-bold text-slate-900">
                      Ảnh 1: Đang phát LIVE
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxImage({
                          url: resolveAssetUrl(activeSubmission.inLiveImageUrl),
                          label: 'Ảnh 1: Đang phát LIVE',
                        })
                      }
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#F05A28] hover:underline"
                    >
                      <ZoomIn className="h-3.5 w-3.5" /> Phóng to
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxImage({
                        url: resolveAssetUrl(activeSubmission.inLiveImageUrl),
                        label: 'Ảnh 1: Đang phát LIVE',
                      })
                    }
                    className="block w-full bg-[#141918]"
                  >
                    <ProofImage
                      src={resolveAssetUrl(activeSubmission.inLiveImageUrl)}
                      alt="Ảnh đang LIVE"
                      className="h-72 w-full object-contain hover:opacity-95 transition-opacity"
                    />
                  </button>
                </GlassCard>

                <GlassCard className="overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-900/10 px-4 py-3">
                    <span className="text-xs font-bold text-slate-900">
                      Ảnh 2: Báo cáo tổng kết
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxImage({
                          url: resolveAssetUrl(activeSubmission.summaryImageUrl),
                          label: 'Ảnh 2: Báo cáo tổng kết',
                        })
                      }
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#F05A28] hover:underline"
                    >
                      <ZoomIn className="h-3.5 w-3.5" /> Phóng to
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxImage({
                        url: resolveAssetUrl(activeSubmission.summaryImageUrl),
                        label: 'Ảnh 2: Báo cáo tổng kết',
                      })
                    }
                    className="block w-full bg-[#141918]"
                  >
                    <ProofImage
                      src={resolveAssetUrl(activeSubmission.summaryImageUrl)}
                      alt="Ảnh báo cáo tổng kết"
                      className="h-72 w-full object-contain hover:opacity-95 transition-opacity"
                    />
                  </button>
                </GlassCard>
              </div>
            </div>

            {/* RIGHT COLUMN: Editable Metrics Form + History */}
            <div className="lg:col-span-5 space-y-5">
              <GlassCard variant="strong">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle>{activeSubmission.user?.fullName}</CardTitle>
                      <CardDescription>
                        {activeSubmission.user?.phone}
                        {activeSubmission.user?.employeeCode
                          ? ` • ${activeSubmission.user.employeeCode}`
                          : ''}
                      </CardDescription>
                    </div>
                    <PlatformBadge platform={activeSubmission.platform} />
                  </div>
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="tabular-nums">
                      Nộp: {formatVnDateTime(activeSubmission.submittedAt)}
                    </span>
                    {getSafeExternalUrl(activeSubmission.channelUrl) && (
                      <a
                        href={getSafeExternalUrl(activeSubmission.channelUrl)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-[#F05A28] hover:underline"
                      >
                        Link kênh <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="review-duration" className="text-xs">
                        Thời lượng (phút)
                      </Label>
                      <Input
                        id="review-duration"
                        type="number"
                        min={0}
                        value={durationMinutes}
                        onChange={(e) => setDurationMinutes(Number(e.target.value))}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="review-views" className="text-xs">
                        Lượt xem
                      </Label>
                      <Input
                        id="review-views"
                        data-testid="review-views-input"
                        type="number"
                        min={0}
                        value={viewsCount}
                        onChange={(e) => setViewsCount(Number(e.target.value))}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="review-interactions" className="text-xs">
                        Tương tác
                      </Label>
                      <Input
                        id="review-interactions"
                        type="number"
                        min={0}
                        value={interactionsCount}
                        onChange={(e) =>
                          setInteractionsCount(Number(e.target.value))
                        }
                      />
                    </div>
                  </div>

                  {/* Quick rejection reasons */}
                  <div className="space-y-1.5">
                    <Label className="text-xs">
                      Lý do từ chối nhanh (nếu từ chối)
                    </Label>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_REJECTION_REASONS.map((reason) => (
                        <button
                          key={reason}
                          type="button"
                          onClick={() => setRejectionReason(reason)}
                          className={cn(
                            'min-h-[34px] rounded-xl border px-3 py-1.5 text-[11px] font-semibold transition-all text-left active:scale-[0.98]',
                            rejectionReason === reason
                              ? 'border-[#F05A28] bg-[#F05A28]/10 text-[#9A2E0B]'
                              : 'border-slate-300/70 bg-white/70 text-slate-600 hover:bg-white',
                          )}
                        >
                          {reason}
                        </button>
                      ))}
                    </div>
                    <Input
                      placeholder="Hoặc nhập lý do từ chối cụ thể..."
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="review-note" className="text-xs">
                      Ghi chú hậu kiểm nội bộ
                    </Label>
                    <Textarea
                      id="review-note"
                      placeholder="VD: Đã đối chiếu ảnh gốc, cập nhật đúng số lượt xem..."
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <Button
                      type="button"
                      variant="success"
                      size="lg"
                      disabled={reviewMutation.isPending}
                      data-testid="admin-approve-btn"
                      onClick={() => handleDecision(SubmissionStatus.APPROVED)}
                    >
                      {reviewMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                      Duyệt hợp lệ
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="lg"
                      disabled={reviewMutation.isPending}
                      data-testid="admin-reject-btn"
                      onClick={() => handleDecision(SubmissionStatus.REJECTED)}
                    >
                      <XCircle className="h-4 w-4" />
                      Từ chối
                    </Button>
                  </div>
                </CardContent>
              </GlassCard>

              {/* Audit Timeline */}
              <GlassCard>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <History className="h-4 w-4 text-[#F05A28]" />
                    Lịch sử thao tác
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {activeSubmission.auditLogs &&
                  activeSubmission.auditLogs.length > 0 ? (
                    activeSubmission.auditLogs.map((log) => {
                      const actorDisplay = getAuditActorDisplay(log);
                      return (
                        <div
                          key={log.id}
                          className="rounded-2xl border border-slate-900/5 bg-white/75 p-3 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-900">
                              {getAuditActionLabel(log.action)}
                            </span>
                            <span className="text-slate-400 tabular-nums">
                              {formatVnDateTime(log.createdAt)}
                            </span>
                          </div>
                          <p className="text-slate-600">
                            {getSubmissionStatusLabel(log.oldStatus)} →{' '}
                            <strong>
                              {getSubmissionStatusLabel(log.newStatus)}
                            </strong>{' '}
                            • bởi {actorDisplay}
                          </p>
                          {log.note && (
                            <p className="text-slate-500 italic">{log.note}</p>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-xs text-slate-400">Chưa có lịch sử thao tác.</p>
                  )}
                </CardContent>
              </GlassCard>
            </div>
          </div>
        )}
      </div>

      {/* Image Lightbox Modal */}
      <Modal
        open={!!lightboxImage}
        onClose={() => setLightboxImage(null)}
        title={lightboxImage?.label}
        maxWidthClass="max-w-4xl"
      >
        {lightboxImage && (
          <div className="rounded-2xl bg-[#141918] p-2">
            <img
              src={lightboxImage.url}
              alt={lightboxImage.label}
              className="max-h-[75vh] w-full object-contain"
            />
          </div>
        )}
      </Modal>
    </AdminShell>
  );
}

export default function AdminReviewPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#F05A28]" />
        </div>
      }
    >
      <AdminReviewContent />
    </Suspense>
  );
}
