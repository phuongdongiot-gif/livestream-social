'use client';

import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Camera,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  Hash,
  Heart,
  Link2,
  Loader2,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_PROJECT_NAME,
  DEFAULT_REWARD_PER_SESSION_VND,
  Platform,
  SubmissionDto,
  SubmissionStatus,
} from 'shared';
import { toast } from 'sonner';
import { AppShell } from '@/components/app-shell';
import {
  ContestCountdownBanner,
  getContestWindowState,
} from '@/components/features/contest-countdown-banner';
import { ImageDropzone } from '@/components/features/image-dropzone';
import { SubmitPageSkeleton } from '@/components/features/page-skeletons';
import { ProcessingOverlay } from '@/components/features/processing-overlay';
import { PlatformBadge, StatusBadge } from '@/components/status-badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { PlatformIcon } from '@/components/ui/platform-icon';
import { SegmentedProgress } from '@/components/ui/segmented-progress';
import { usePublicContestConfigQuery } from '@/hooks/queries/use-leaderboard';
import {
  useMySubmissionsQuery,
  useRegisterLiveLinkMutation,
  useSubmitProofMutation,
} from '@/hooks/queries/use-submissions';
import { useFilePreview } from '@/hooks/use-file-preview';
import { useAuth } from '@/lib/auth-context';
import { buildLoginRedirectUrl } from '@/utils/auth-redirect';
import { cn } from '@/utils/cn';
import { formatVnDateTime } from '@/utils/date';
import { ApiError } from '@/utils/error';
import { formatDuration, formatNumber, formatVnd } from '@/utils/format';
import { getSafeExternalUrl } from '@/utils/url';

function SubmitPageContent() {
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedSlotParam = searchParams.get('slot');

  const { data: myData } = useMySubmissionsQuery(undefined, !!user);
  const { data: publicConfig } = usePublicContestConfigQuery();
  const registerLinkMutation = useRegisterLiveLinkMutation();
  const submitProofMutation = useSubmitProofMutation();

  const projectName = publicConfig?.projectName || DEFAULT_PROJECT_NAME;
  const rewardPerSession =
    publicConfig?.rewardPerSessionVnd ?? DEFAULT_REWARD_PER_SESSION_VND;
  const windowState = getContestWindowState(publicConfig);

  const maxPerDay = myData?.maxPerDay ?? 3;
  const totalStepsPerDay = myData?.totalStepsPerDay ?? maxPerDay * 2;
  const completedStepsToday =
    myData?.completedStepsToday ?? Math.min(totalStepsPerDay, (myData?.todayCount ?? 0) * 2);
  const manualReviewAll = myData?.manualReviewAll ?? true;
  const projectKeywords = myData?.projectKeywords ?? [];

  const slotMap = useMemo(() => {
    const map = new Map<number, SubmissionDto>();
    const sessions = myData?.todaySessions ?? [];
    sessions.forEach((session, idx) => {
      const slot =
        typeof session.sessionSlot === 'number' &&
        session.sessionSlot >= 1 &&
        session.sessionSlot <= maxPerDay
          ? session.sessionSlot
          : idx + 1;
      if (!map.has(slot)) {
        map.set(slot, session);
      }
    });
    return map;
  }, [myData?.todaySessions, maxPerDay]);

  const [activeSlot, setActiveSlot] = useState<number>(1);
  const hasAutoSelectedRef = useRef(false);

  // Sync initial or URL-requested slot cleanly
  useEffect(() => {
    if (requestedSlotParam) {
      const parsed = Number.parseInt(requestedSlotParam, 10);
      if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= maxPerDay) {
        setActiveSlot(parsed);
        hasAutoSelectedRef.current = true;
        return;
      }
    }

    if (!hasAutoSelectedRef.current && myData) {
      hasAutoSelectedRef.current = true;
      // 1. Prioritize first slot waiting for Step 2 (LINK_SUBMITTED)
      for (let i = 1; i <= maxPerDay; i++) {
        if (slotMap.get(i)?.status === SubmissionStatus.LINK_SUBMITTED) {
          setActiveSlot(i);
          return;
        }
      }
      // 2. Otherwise pick first empty slot
      for (let i = 1; i <= maxPerDay; i++) {
        if (!slotMap.has(i)) {
          setActiveSlot(i);
          return;
        }
      }
      setActiveSlot(1);
    }
  }, [requestedSlotParam, myData, maxPerDay, slotMap]);

  const activeSession = slotMap.get(activeSlot) ?? null;
  const isStep1Done = !!activeSession;
  const isWaitingForProof =
    activeSession?.status === SubmissionStatus.LINK_SUBMITTED;
  const isSlotCompleted =
    !!activeSession &&
    activeSession.status !== SubmissionStatus.LINK_SUBMITTED;

  const [editingLink, setEditingLink] = useState(false);
  const [platform, setPlatform] = useState<Platform>(Platform.TIKTOK);
  const [channelUrl, setChannelUrl] = useState('');
  const [channelError, setChannelError] = useState<string | null>(null);

  const inLive = useFilePreview();
  const summary = useFilePreview();

  const [processingStep, setProcessingStep] = useState(0);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [copiedTag, setCopiedTag] = useState<string | null>(null);
  const [resultSubmission, setResultSubmission] = useState<
    (SubmissionDto & { todayCount?: number; maxPerDay?: number }) | null
  >(null);

  // Reset form inputs when switching slots
  useEffect(() => {
    setEditingLink(false);
    setChannelError(null);
    if (activeSession) {
      setPlatform(activeSession.platform);
      setChannelUrl(activeSession.channelUrl);
    } else {
      setPlatform(Platform.TIKTOK);
      setChannelUrl('');
    }
    inLive.reset();
    summary.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSlot, activeSession?.id]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace(buildLoginRedirectUrl('/submit'));
    }
  }, [authLoading, user, router]);

  const progressPct = Math.min(
    100,
    Math.round((completedStepsToday / Math.max(1, totalStepsPerDay)) * 100),
  );
  const isAllPartsDone = completedStepsToday >= totalStepsPerDay;

  const nextOpenSlot = useMemo(() => {
    for (let i = 1; i <= maxPerDay; i++) {
      if (i !== activeSlot && slotMap.get(i)?.status === SubmissionStatus.LINK_SUBMITTED) {
        return i;
      }
    }
    for (let i = 1; i <= maxPerDay; i++) {
      if (i !== activeSlot && !slotMap.has(i)) {
        return i;
      }
    }
    return null;
  }, [activeSlot, maxPerDay, slotMap]);

  const formatKeywordTag = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return '';
    return trimmed.startsWith('#') || trimmed.includes(' ')
      ? trimmed
      : `#${trimmed}`;
  };

  const handleCopyKeyword = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTag(key);
      toast.success(`Đã sao chép "${text}"`);
      window.setTimeout(() => {
        setCopiedTag((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      toast.error('Không thể sao chép tự động. Vui lòng chọn và copy thủ công.');
    }
  };

  const handleChannelUrlChange = (rawValue: string) => {
    setChannelUrl(rawValue);
    if (channelError) setChannelError(null);
    const detected = detectPlatformFromUrl(rawValue);
    if (detected) {
      setPlatform(detected);
    }
  };

  const handlePasteChannelUrl = async () => {
    try {
      const rawText = (await navigator.clipboard.readText()).trim();
      if (!rawText) {
        toast.info('Bộ nhớ tạm đang trống. Hãy sao chép link LIVE rồi bấm dán.');
        return;
      }
      const normalized = extractAndNormalizeLiveUrl(rawText);
      setChannelUrl(normalized);
      if (channelError) setChannelError(null);
      const detected = detectPlatformFromUrl(normalized);
      if (detected) {
        setPlatform(detected);
      }
      toast.success(
        detected
          ? `Đã dán link & tự chọn ${detected === Platform.TIKTOK ? 'TikTok' : 'Facebook'}!`
          : 'Đã dán đường dẫn LIVE!',
      );
    } catch {
      toast.error('Trình duyệt chưa cấp quyền dán nhanh. Vui lòng chạm giữ ô nhập để dán.');
    }
  };

  const handleRegisterLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUrl = extractAndNormalizeLiveUrl(channelUrl);
    if (!trimmedUrl) {
      setChannelError('Vui lòng nhập đường dẫn kênh hoặc phiên LIVE.');
      toast.error('Vui lòng nhập đường dẫn phiên LIVE trước khi lưu.');
      return;
    }

    if (trimmedUrl !== channelUrl) {
      setChannelUrl(trimmedUrl);
    }

    try {
      const parsed = new URL(trimmedUrl);
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        throw new Error('bad protocol');
      }
      setChannelError(null);
    } catch {
      setChannelError(
        'Link kênh chưa đúng định dạng (VD: https://www.tiktok.com/@tenkenh/live).',
      );
      toast.error('Link phiên LIVE chưa đúng định dạng.');
      return;
    }

    try {
      await registerLinkMutation.mutateAsync({
        platform,
        channelUrl: trimmedUrl,
        sessionSlot: activeSlot,
      });
      setEditingLink(false);
      toast.success(
        editingLink
          ? `Đã cập nhật link Phiên ${activeSlot}!`
          : `Đã xong Bước 1 (Phiên ${activeSlot})! Sau khi kết thúc LIVE hãy nộp 2 ảnh ở Bước 2.`,
      );
    } catch (error) {
      const msg =
        error instanceof ApiError
          ? error.message
          : 'Không thể lưu link LIVE. Vui lòng thử lại.';
      toast.error(msg);
    }
  };

  const handleSubmitProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession) return;

    let hasError = false;
    if (!inLive.file) {
      inLive.setError(
        'Vui lòng tải lên Ảnh 1 (Ảnh đang LIVE có content / #hashtag dự án).',
      );
      hasError = true;
    }
    if (!summary.file) {
      summary.setError(
        'Vui lòng tải lên Ảnh 2 (Ảnh báo cáo tổng kết sau LIVE).',
      );
      hasError = true;
    }

    if (hasError || !inLive.file || !summary.file) {
      toast.error('Vui lòng tải lên đầy đủ 02 ảnh minh chứng.');
      return;
    }

    setProcessingStep(0);
    setUploadPercent(15);

    const t1 = window.setTimeout(() => setProcessingStep(1), 450);
    const t2 = window.setTimeout(() => setProcessingStep(2), 950);

    try {
      const submission = await submitProofMutation.mutateAsync({
        submissionId: activeSession.id,
        inLiveImage: inLive.file,
        summaryImage: summary.file,
        onUploadProgress: (pct) => {
          setUploadPercent(pct);
          if (pct >= 100) setProcessingStep((prev) => Math.max(prev, 1));
        },
      });

      setProcessingStep(2);
      inLive.reset();
      summary.reset();
      setUploadPercent(0);
      setResultSubmission(submission);
    } catch (error) {
      const msg =
        error instanceof ApiError
          ? error.message
          : 'Không thể gửi 02 ảnh minh chứng. Vui lòng thử lại.';
      toast.error(msg);
    } finally {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    }
  };

  const handleGoNextSlot = () => {
    setResultSubmission(null);
    if (nextOpenSlot) {
      setActiveSlot(nextOpenSlot);
    }
  };

  if (authLoading || !user) {
    return (
      <AppShell>
        <SubmitPageSkeleton />
      </AppShell>
    );
  }

  const showStep1Form = !isStep1Done || (isWaitingForProof && editingLink);

  return (
    <AppShell>
      <div className="space-y-4">
        <ContestCountdownBanner config={publicConfig} compact />
        <div className="grid gap-5 lg:grid-cols-12 items-start min-w-0">
        {/* LEFT COLUMN (4/12): 6-Part Daily Progress Tracker + Quick-Copy Hashtags (Below Form on Mobile so Form is Above the Fold!) */}
        <aside className="order-2 lg:order-1 lg:col-span-4 space-y-4 lg:sticky lg:top-24 min-w-0">
          <section className="pop-card-marigold rounded-2xl sm:rounded-[26px] p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-[#9CE2EB] px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-[#4E1313]">
                Hôm nay • UTC+7
              </span>
              <span
                className={cn(
                  'rounded-full px-3 py-0.5 text-xs font-black whitespace-nowrap',
                  isAllPartsDone
                    ? 'bg-[#4E1313] text-[#FFA928]'
                    : 'bg-[#FF9EC9] text-[#4E1313]',
                )}
              >
                {isAllPartsDone
                  ? `Đủ ${totalStepsPerDay}/${totalStepsPerDay} phần`
                  : `Còn ${totalStepsPerDay - completedStepsToday} phần`}
              </span>
            </div>

            <div>
              <h1 className="text-2xl sm:text-[26px] font-black text-[#4E1313] tabular-nums leading-tight">
                Tiến độ hôm nay:{' '}
                <span className="whitespace-nowrap">
                  {completedStepsToday} / {totalStepsPerDay} phần
                </span>
              </h1>
              <p className="mt-1 text-xs font-semibold text-[#4E1313]/75">
                {maxPerDay} phiên LIVE × 2 bước (B1: Nộp link • B2: Nộp 2 ảnh)
              </p>
            </div>

            {/* Interactive 3 Sessions × 2 Steps Tracker */}
            <div className="space-y-2">
              {Array.from({ length: maxPerDay }).map((_, idx) => {
                const slotNum = idx + 1;
                const s = slotMap.get(slotNum);
                const b1Done = !!s;
                const b2Done = !!s && s.status !== SubmissionStatus.LINK_SUBMITTED;
                const isSelected = activeSlot === slotNum;

                return (
                  <button
                    key={slotNum}
                    type="button"
                    onClick={() => setActiveSlot(slotNum)}
                    className={cn(
                      'w-full flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-left transition-all cursor-pointer border-2',
                      isSelected
                        ? 'bg-[#4E1313] text-[#FFF9F0] border-[#4E1313] shadow-xs'
                        : 'bg-[#FFF9F0]/85 text-[#4E1313] border-transparent hover:bg-[#FFF9F0]',
                    )}
                  >
                    <span className="text-xs font-black whitespace-nowrap">
                      Phiên {slotNum}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black whitespace-nowrap',
                          b1Done
                            ? isSelected
                              ? 'bg-[#FFA928] text-[#4E1313]'
                              : 'bg-emerald-100 text-emerald-800'
                            : isSelected
                              ? 'bg-white/15 text-[#FFF9F0]/75'
                              : 'bg-[#4E1313]/8 text-[#4E1313]/55',
                        )}
                      >
                        {b1Done ? <Check className="h-2.5 w-2.5 stroke-[3]" /> : null}
                        B1: Link
                      </span>
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black whitespace-nowrap',
                          b2Done
                            ? isSelected
                              ? 'bg-[#9CE2EB] text-[#4E1313]'
                              : 'bg-emerald-100 text-emerald-800'
                            : b1Done
                              ? isSelected
                                ? 'bg-[#FF9EC9] text-[#4E1313]'
                                : 'bg-amber-100 text-amber-800'
                              : isSelected
                                ? 'bg-white/15 text-[#FFF9F0]/75'
                                : 'bg-[#4E1313]/8 text-[#4E1313]/55',
                        )}
                      >
                        {b2Done ? <Check className="h-2.5 w-2.5 stroke-[3]" /> : null}
                        B2: 2 Ảnh
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Cohesive Deep Espresso Tick Bar */}
            <SegmentedProgress
              value={progressPct}
              segments={18}
              tone="espresso"
              label={`Hoàn thành ${completedStepsToday}/${totalStepsPerDay} phần hôm nay`}
            />
          </section>

          {/* Quick-Copy Project Hashtags / Content Keywords (Mobile + Desktop) */}
          {projectKeywords.length > 0 && (
            <section className="pop-card rounded-2xl sm:rounded-[26px] p-4 sm:p-5 space-y-3 border-2 border-[#4E1313]/10">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[13px] font-black uppercase tracking-wide text-[#4E1313] flex items-center gap-1.5 whitespace-nowrap">
                  <Hash className="h-4 w-4 shrink-0 text-[#FFA928]" />
                  Hashtag dự án
                </h2>
                {projectKeywords.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyKeyword(
                        projectKeywords.map(formatKeywordTag).filter(Boolean).join(' '),
                        '__ALL__',
                      )
                    }
                    className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-full bg-[#4E1313] px-2.5 py-1 text-[11px] font-black text-[#FFA928] hover:bg-[#6A1B1B] transition-colors cursor-pointer"
                  >
                    {copiedTag === '__ALL__' ? (
                      <>
                        <Check className="h-3 w-3" /> Đã copy
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Copy hết
                      </>
                    )}
                  </button>
                )}
              </div>
              <p className="text-xs font-medium text-[#4E1313]/75 leading-relaxed">
                Chạm để sao chép nhanh và gắn vào tiêu đề LIVE hoặc bình luận ghim — <strong>không cần ghép banner</strong>:
              </p>
              <div className="flex flex-wrap gap-2">
                {projectKeywords.map((rawKw) => {
                  const tag = formatKeywordTag(rawKw);
                  if (!tag) return null;
                  const isCopied = copiedTag === rawKw;
                  return (
                    <button
                      key={rawKw}
                      type="button"
                      onClick={() => handleCopyKeyword(tag, rawKw)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-xs font-black transition-all active:scale-95 cursor-pointer',
                        isCopied
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                          : 'border-[#4E1313]/15 bg-[#FFF9F0] text-[#4E1313] hover:border-[#4E1313] hover:bg-[#FFA928]/25',
                      )}
                    >
                      <span>{tag}</span>
                      {isCopied ? (
                        <Check className="h-3 w-3 shrink-0" />
                      ) : (
                        <Copy className="h-3 w-3 shrink-0 opacity-60" />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Compact Rules Guide Card (Desktop) */}
          <section className="hidden lg:block pop-card-aqua rounded-[28px] p-5 space-y-3">
            <h2 className="text-sm font-black uppercase tracking-wide text-[#4E1313] flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" />
              Quy trình 2 bước mỗi phiên
            </h2>
            <ul className="space-y-2.5 text-xs font-semibold text-[#4E1313]/85">
              <li className="flex items-start gap-2">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#4E1313] text-[10px] font-black text-[#FFA928]">
                  B1
                </span>
                <span>
                  Lúc bắt đầu LIVE: dán <strong>link kênh / phiên LIVE</strong> để hệ thống ghi nhận.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#4E1313] text-[10px] font-black text-[#FFA928]">
                  B2
                </span>
                <span>
                  Sau khi kết thúc LIVE (≥ <strong>90 phút</strong>): nộp <strong>02 ảnh minh chứng</strong> trong vòng 24 giờ.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#4E1313] text-[10px] font-black text-[#FFA928]">
                  ✓
                </span>
                <span>
                  Ảnh 1 rõ <strong>content / #hashtag dự án</strong> (không cần banner); Ảnh 2 là báo cáo gốc chưa từng nộp.
                </span>
              </li>
            </ul>
          </section>
        </aside>

        {/* RIGHT COLUMN (8/12): Active Session 2-Step Workspace (First Above-the-Fold on Mobile!) */}
        <section className="order-1 lg:order-2 lg:col-span-8 pop-card rounded-2xl sm:rounded-[26px] p-4 sm:p-6 space-y-4 sm:space-y-5 min-w-0">
          {/* Header + Inline Mobile Progress Badge + Quick Session Switcher */}
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2.5">
              <div className="min-w-0">
                <h2 className="text-lg sm:text-xl font-black text-[#4E1313] flex items-center gap-2">
                  <span className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-[#FF9EC9] text-[#4E1313]">
                    <UploadCloud className="h-4 w-4 sm:h-5 sm:w-5" />
                  </span>
                  <span>Phiên LIVE {activeSlot}</span>
                </h2>
                <p className="mt-1 text-xs sm:text-sm font-medium text-[#4E1313]/75 leading-snug">
                  {showStep1Form
                    ? 'Bước 1/2: Chọn TikTok hoặc Facebook, dán link phiên LIVE rồi bấm Lưu.'
                    : isWaitingForProof
                      ? 'Bước 2/2: Tải lên 02 ảnh minh chứng sau khi kết thúc LIVE.'
                      : 'Phiên LIVE này đã hoàn tất cả 2 bước trong hôm nay.'}
                </p>
              </div>

              <span className="lg:hidden inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-[#FFA928]/35 border border-[#4E1313]/12 px-2.5 text-[11px] font-black text-[#4E1313] tabular-nums">
                {completedStepsToday}/{totalStepsPerDay} phần
              </span>
            </div>

            {rewardPerSession > 0 && (
              <div className="inline-flex flex-wrap items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200/80 px-3 py-1.5 text-[11px] font-extrabold text-emerald-900">
                <span>
                  Mỗi phiên LIVE hợp lệ (≥ {publicConfig?.minDurationMinutes ?? 90} phút) về dự án{' '}
                  <strong>{projectName}</strong> nhận ngay{' '}
                  <strong className="text-emerald-700">+{formatVnd(rewardPerSession)}</strong>
                </span>
              </div>
            )}

            <div className="grid grid-cols-3 gap-1.5 rounded-xl sm:rounded-full bg-[#FFF9F0] border-2 border-[#4E1313]/10 p-1 w-full sm:w-auto sm:inline-grid">
              {Array.from({ length: maxPerDay }).map((_, idx) => {
                const slotNum = idx + 1;
                const s = slotMap.get(slotNum);
                const doneParts = !s
                  ? 0
                  : s.status === SubmissionStatus.LINK_SUBMITTED
                    ? 1
                    : 2;
                const active = activeSlot === slotNum;
                return (
                  <button
                    key={slotNum}
                    type="button"
                    data-testid={`slot-tab-${slotNum}`}
                    onClick={() => setActiveSlot(slotNum)}
                    className={cn(
                      'inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg sm:rounded-full px-2.5 sm:px-3 py-1.5 text-xs font-black transition-all whitespace-nowrap cursor-pointer active:scale-95',
                      active
                        ? 'bg-[#4E1313] text-[#FFA928] shadow-xs'
                        : 'text-[#4E1313]/70 hover:text-[#4E1313]',
                    )}
                  >
                    <span>Phiên {slotNum}</span>
                    <span
                      className={cn(
                        'rounded-full px-1.5 py-0.2 text-[10px] tabular-nums',
                        active
                          ? 'bg-white/15 text-[#FFF9F0]'
                          : doneParts === 2
                            ? 'bg-emerald-100 text-emerald-800'
                            : doneParts === 1
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-[#4E1313]/8 text-[#4E1313]/60',
                      )}
                    >
                      {doneParts}/2
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Slim, Calm 2-Step Indicator (Lightweight inline bar on Mobile, Full Stepper on sm+) */}
          <div className="flex items-center gap-2 rounded-xl bg-[#FFF9F0] border border-[#4E1313]/10 px-3 py-2 sm:grid sm:grid-cols-2 sm:gap-2.5 sm:bg-transparent sm:border-0 sm:p-0">
            <div
              className={cn(
                'flex flex-1 items-center gap-2 sm:rounded-2xl sm:border-2 sm:px-3.5 sm:py-2.5 transition-all',
                isStep1Done && !editingLink
                  ? 'text-emerald-800 sm:border-emerald-300 sm:bg-emerald-50/80 sm:text-emerald-900'
                  : 'text-[#4E1313] sm:border-[#4E1313] sm:bg-[#FFA928]/20',
              )}
            >
              <span
                className={cn(
                  'flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-full text-[11px] sm:text-xs font-black',
                  isStep1Done && !editingLink
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#4E1313] text-[#FFA928]',
                )}
              >
                {isStep1Done && !editingLink ? (
                  <Check className="h-3.5 w-3.5 stroke-[3]" />
                ) : (
                  '1'
                )}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-black leading-tight whitespace-nowrap">
                  Nộp link LIVE
                </p>
                <p className="hidden sm:block text-[11px] font-semibold opacity-75 truncate">
                  {isStep1Done ? 'Đã ghi nhận link' : 'Khi bắt đầu LIVE'}
                </p>
              </div>
            </div>

            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#4E1313]/35 sm:hidden" />

            <div
              className={cn(
                'flex flex-1 items-center gap-2 sm:rounded-2xl sm:border-2 sm:px-3.5 sm:py-2.5 transition-all',
                isSlotCompleted
                  ? 'text-emerald-800 sm:border-emerald-300 sm:bg-emerald-50/80 sm:text-emerald-900'
                  : isWaitingForProof && !editingLink
                    ? 'text-[#4E1313] sm:border-[#4E1313] sm:bg-[#9CE2EB]/40'
                    : 'text-[#4E1313]/50 sm:border-[#4E1313]/12 sm:bg-[#FFF9F0]/60',
              )}
            >
              <span
                className={cn(
                  'flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-full text-[11px] sm:text-xs font-black',
                  isSlotCompleted
                    ? 'bg-emerald-600 text-white'
                    : isWaitingForProof && !editingLink
                      ? 'bg-[#4E1313] text-[#FFA928]'
                      : 'bg-[#4E1313]/12 text-[#4E1313]/60',
                )}
              >
                {isSlotCompleted ? (
                  <Check className="h-3.5 w-3.5 stroke-[3]" />
                ) : (
                  '2'
                )}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-black leading-tight whitespace-nowrap">
                  Nộp 02 ảnh
                </p>
                <p className="hidden sm:block text-[11px] font-semibold opacity-75 truncate">
                  {isSlotCompleted
                    ? 'Đã nộp minh chứng'
                    : isWaitingForProof
                      ? 'Sẵn sàng tải ảnh'
                      : 'Sau phiên LIVE'}
                </p>
              </div>
            </div>
          </div>

          {/* ================= STEP 1 FORM: REGISTER LIVE LINK ================= */}
          {showStep1Form && (
            <form onSubmit={handleRegisterLink} className="space-y-5" noValidate>
              <div className="space-y-2">
                <Label className="text-sm font-black text-[#4E1313]">
                  1. Chọn nền tảng phát LIVE
                </Label>
                <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                  <button
                    type="button"
                    data-testid="platform-tiktok"
                    onClick={() => setPlatform(Platform.TIKTOK)}
                    className={cn(
                      'relative flex items-center gap-2.5 sm:gap-3 rounded-xl sm:rounded-2xl border-2 px-3 py-3 sm:px-3.5 transition-all text-left active:scale-[0.98] cursor-pointer min-h-[64px]',
                      platform === Platform.TIKTOK
                        ? 'border-[#4E1313] bg-[#FF9EC9]/55 shadow-xs'
                        : 'border-[#4E1313]/12 bg-[#FFF9F0] hover:bg-[#FF9EC9]/20',
                    )}
                  >
                    <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-[#4E1313] text-[#FFF9F0]">
                      <PlatformIcon platform={Platform.TIKTOK} className="h-4 w-4 sm:h-5 sm:w-5" />
                    </div>
                    <div className="min-w-0 sm:pr-5">
                      <p className="text-[13px] sm:text-sm font-black text-[#4E1313] whitespace-nowrap">
                        TikTok<span className="hidden sm:inline"> Live</span>
                      </p>
                      <p className="text-[10px] sm:text-[11px] font-semibold text-[#4E1313]/70 truncate">
                        TikTok Studio
                      </p>
                    </div>
                    {platform === Platform.TIKTOK && (
                      <motion.span
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: 'spring', stiffness: 560, damping: 28 }}
                        className="absolute right-2 top-2 sm:right-3 sm:top-1/2 sm:-translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full bg-[#4E1313] text-[#FFA928]"
                      >
                        <Check className="h-3 w-3 stroke-[3]" />
                      </motion.span>
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="platform-facebook"
                    onClick={() => setPlatform(Platform.FACEBOOK)}
                    className={cn(
                      'relative flex items-center gap-2.5 sm:gap-3 rounded-xl sm:rounded-2xl border-2 px-3 py-3 sm:px-3.5 transition-all text-left active:scale-[0.98] cursor-pointer min-h-[64px]',
                      platform === Platform.FACEBOOK
                        ? 'border-[#4E1313] bg-[#9CE2EB]/65 shadow-xs'
                        : 'border-[#4E1313]/12 bg-[#FFF9F0] hover:bg-[#9CE2EB]/25',
                    )}
                  >
                    <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white">
                      <PlatformIcon platform={Platform.FACEBOOK} className="h-4 w-4 sm:h-5 sm:w-5" />
                    </div>
                    <div className="min-w-0 sm:pr-5">
                      <p className="text-[13px] sm:text-sm font-black text-[#4E1313] whitespace-nowrap">
                        Facebook<span className="hidden sm:inline"> Live</span>
                      </p>
                      <p className="text-[10px] sm:text-[11px] font-semibold text-[#4E1313]/70 truncate">
                        Page / Cá nhân
                      </p>
                    </div>
                    {platform === Platform.FACEBOOK && (
                      <motion.span
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: 'spring', stiffness: 560, damping: 28 }}
                        className="absolute right-2 top-2 sm:right-3 sm:top-1/2 sm:-translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full bg-[#4E1313] text-[#FFA928]"
                      >
                        <Check className="h-3 w-3 stroke-[3]" />
                      </motion.span>
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="channelUrl" className="text-sm font-black text-[#4E1313]">
                  2. Đường dẫn kênh / phiên LIVE *
                </Label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Link2 className="pointer-events-none absolute left-3.5 top-4 h-4 w-4 text-[#4E1313]/45" />
                    <Input
                      id="channelUrl"
                      type="url"
                      inputMode="url"
                      autoComplete="url"
                      value={channelUrl}
                      onChange={(e) => handleChannelUrlChange(e.target.value)}
                      placeholder={
                        platform === Platform.TIKTOK
                          ? 'https://www.tiktok.com/@tenkenh/live'
                          : 'https://www.facebook.com/tenpage/videos/...'
                      }
                      className="h-12 text-base sm:text-sm pl-10 border-2 border-[#4E1313]/15 bg-[#FFF9F0]/60 text-[#4E1313] focus-visible:border-[#4E1313]"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void handlePasteChannelUrl()}
                    className="h-12 shrink-0 rounded-xl sm:rounded-2xl border-2 border-[#4E1313]/15 bg-[#FFF9F0] px-3.5 text-xs font-black text-[#4E1313] hover:bg-[#FFA928]/25 active:scale-95"
                  >
                    <ClipboardPaste className="h-4 w-4 shrink-0" />
                    <span>Dán</span>
                  </Button>
                </div>
                {channelError && (
                  <p className="flex items-center gap-1.5 text-xs font-bold text-rose-700">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {channelError}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="submit"
                  size="lg"
                  className="flex-1 h-12 sm:h-14 rounded-xl sm:rounded-full bg-[#4E1313] text-[#FFF9F0] text-sm sm:text-base font-black shadow-[0_10px_24px_rgba(78,19,19,0.22)] hover:bg-[#6A1B1B]"
                  disabled={
                    registerLinkMutation.isPending ||
                    windowState.isLockedForSubmit
                  }
                  data-testid="submit-link-btn"
                >
                  {registerLinkMutation.isPending ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin text-[#FFA928]" />
                      Đang lưu link LIVE...
                    </>
                  ) : (
                    <>
                      <Link2 className="h-4 w-4 text-[#FFA928]" />
                      {editingLink
                        ? `Cập nhật link Phiên ${activeSlot}`
                        : `Lưu Bước 1: Nộp link Phiên ${activeSlot}`}
                    </>
                  )}
                </Button>

                {editingLink && (
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className="h-12 sm:h-14 rounded-xl sm:rounded-full px-5 font-black"
                    onClick={() => setEditingLink(false)}
                  >
                    Quay lại Bước 2
                  </Button>
                )}
              </div>
            </form>
          )}

          {/* ================= STEP 2 FORM: UPLOAD 2 PROOF IMAGES ================= */}
          {isWaitingForProof && !editingLink && activeSession && (
            <form onSubmit={handleSubmitProof} className="space-y-5" noValidate>
              {/* Step 1 Done Summary Bar */}
              <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-black text-white">
                      <CheckCircle2 className="h-3 w-3" /> Đã xong Bước 1
                    </span>
                    <PlatformBadge platform={activeSession.platform} />
                    <span className="text-[11px] font-bold text-emerald-900/70 tabular-nums">
                      {formatVnDateTime(
                        activeSession.linkSubmittedAt ?? activeSession.submittedAt,
                      )}
                    </span>
                  </div>
                  {getSafeExternalUrl(activeSession.channelUrl) ? (
                    <a
                      href={getSafeExternalUrl(activeSession.channelUrl)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-emerald-900 hover:underline max-w-full truncate"
                    >
                      <span className="truncate">{activeSession.channelUrl}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  ) : (
                    <p className="text-xs font-bold text-emerald-900 truncate">
                      {activeSession.channelUrl}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setEditingLink(true)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-300 bg-white px-3 py-1.5 text-xs font-black text-emerald-900 hover:bg-emerald-100/60 transition-colors cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Sửa link
                </button>
              </div>

              {/* Two Proof Dropzones */}
              <div className="space-y-3">
                <p className="text-sm font-black text-[#4E1313]">
                  Bước 2: Tải lên 02 ảnh minh chứng sau khi kết thúc phiên LIVE
                </p>
                <div className="grid gap-4 sm:grid-cols-2 items-stretch">
                  <ImageDropzone
                    id="inLiveImage"
                    title="Ảnh 1: Đang phát LIVE"
                    badgeText={`Dự án ${projectName}`}
                    guide={`Ảnh chụp màn hình lúc đang phát LIVE, hiển thị người tham gia và bên dưới có mô tả nội dung dự án ${projectName} kèm #hashtag theo yêu cầu.`}
                    icon={<Camera className="h-5 w-5" />}
                    file={inLive.file}
                    previewUrl={inLive.previewUrl}
                    error={inLive.error}
                    onSelectFile={inLive.selectFile}
                  />

                  <ImageDropzone
                    id="summaryImage"
                    title="Ảnh 2: Báo cáo tổng kết"
                    badgeText="Số liệu sau LIVE"
                    guide="Ảnh chụp màn hình tổng kết ngay sau khi kết thúc LIVE: thấy rõ thời lượng, lượt xem, tương tác."
                    icon={<BarChart3 className="h-5 w-5" />}
                    file={summary.file}
                    previewUrl={summary.previewUrl}
                    error={summary.error}
                    onSelectFile={summary.selectFile}
                  />
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full h-12 sm:h-14 rounded-xl sm:rounded-full bg-[#4E1313] text-[#FFF9F0] text-sm sm:text-base font-black shadow-[0_10px_24px_rgba(78,19,19,0.22)] hover:bg-[#6A1B1B]"
                disabled={
                  submitProofMutation.isPending || windowState.isLockedForSubmit
                }
                data-testid="submit-livestream-btn"
              >
                {submitProofMutation.isPending ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin text-[#FFA928]" />
                    {manualReviewAll
                      ? 'Đang tải ảnh và ghi nhận bài nộp...'
                      : 'Đang phân tích và chấm điểm...'}
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 text-[#FFA928]" />
                    Hoàn tất Bước 2: Gửi 02 ảnh Phiên {activeSlot}
                  </>
                )}
              </Button>
            </form>
          )}

          {/* ================= COMPLETED SLOT SUMMARY ================= */}
          {isSlotCompleted && activeSession && (
            <div className="space-y-5">
              <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/75 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <PlatformBadge platform={activeSession.platform} />
                    <StatusBadge status={activeSession.status} />
                  </div>
                  <span className="text-xs font-bold text-emerald-900/75 tabular-nums">
                    Hoàn tất lúc{' '}
                    {formatVnDateTime(
                      activeSession.proofSubmittedAt ?? activeSession.submittedAt,
                    )}
                  </span>
                </div>
                <p className="text-sm font-black text-emerald-950">
                  Phiên {activeSlot} đã hoàn thành đủ cả 2 bước (2/2 phần)!
                </p>
                {activeSession.status === SubmissionStatus.NEEDS_REVIEW && (
                  <p className="text-xs font-semibold text-emerald-900/80">
                    Bài nộp đã được lưu an toàn và đang chờ Ban Tổ Chức kiểm duyệt, cập nhật điểm lên Bảng xếp hạng.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                <div className="rounded-2xl bg-[#FFF9F0] border border-[#4E1313]/10 p-2.5 sm:p-3.5">
                  <p className="text-[11px] sm:text-xs font-bold text-[#4E1313]/65 flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 shrink-0" /> Thời lượng
                  </p>
                  <p className="mt-1 text-base sm:text-lg font-black text-[#4E1313] tabular-nums">
                    {formatDuration(activeSession.durationMinutes)}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#9CE2EB]/35 border border-[#4E1313]/10 p-2.5 sm:p-3.5">
                  <p className="text-[11px] sm:text-xs font-bold text-[#4E1313]/65 flex items-center gap-1">
                    <Eye className="h-3.5 w-3.5 shrink-0" /> Lượt xem
                  </p>
                  <p className="mt-1 text-base sm:text-lg font-black text-[#4E1313] tabular-nums">
                    {formatNumber(activeSession.viewsCount)}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#FF9EC9]/35 border border-[#4E1313]/10 p-2.5 sm:p-3.5">
                  <p className="text-[11px] sm:text-xs font-bold text-[#4E1313]/65 flex items-center gap-1">
                    <Heart className="h-3.5 w-3.5 shrink-0" /> Tương tác
                  </p>
                  <p className="mt-1 text-base sm:text-lg font-black text-[#4E1313] tabular-nums">
                    {formatNumber(activeSession.interactionsCount)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                {nextOpenSlot && (
                  <Button
                    type="button"
                    size="lg"
                    className="flex-1 h-12 rounded-xl sm:rounded-full bg-[#4E1313] text-[#FFF9F0] font-black hover:bg-[#6A1B1B]"
                    onClick={() => setActiveSlot(nextOpenSlot)}
                  >
                    Chuyển sang Phiên {nextOpenSlot}
                    <ArrowRight className="h-4 w-4 text-[#FFA928]" />
                  </Button>
                )}
                <Link
                  href="/my-submissions"
                  className={cn(
                    buttonVariants({ variant: 'outline', size: 'lg' }),
                    'flex-1 h-12 rounded-xl sm:rounded-full font-black',
                  )}
                >
                  Xem lịch sử nộp bài
                </Link>
              </div>
            </div>
          )}
        </section>
      </div>
      </div>

      {/* Real Upload Progress + 3-step AI Processing Overlay */}
      <ProcessingOverlay
        open={submitProofMutation.isPending}
        stepIndex={processingStep}
        uploadPercent={uploadPercent}
      />

      {/* Result Modal */}
      <Modal
        open={!!resultSubmission}
        onClose={() => setResultSubmission(null)}
        title={
          resultSubmission?.status === SubmissionStatus.NEEDS_REVIEW &&
          !resultSubmission.rejectionReason
            ? 'Đã tiếp nhận bài nộp'
            : 'Kết quả chấm điểm tự động'
        }
        description={
          resultSubmission?.status === SubmissionStatus.NEEDS_REVIEW &&
          !resultSubmission.rejectionReason
            ? 'Minh chứng phiên LIVE của bạn đã được lưu an toàn và chuyển tới Ban Tổ Chức kiểm duyệt.'
            : 'Hệ thống AI Vision và bộ lọc thể lệ đã hoàn tất đánh giá bài nộp của bạn.'
        }
        maxWidthClass="max-w-lg"
      >
        {resultSubmission && (
          <div className="space-y-5" data-testid="submission-result-modal">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#4E1313]/10 bg-[#FFF9F0] p-4">
              <div className="flex items-center gap-2">
                <PlatformBadge platform={resultSubmission.platform} />
                <StatusBadge status={resultSubmission.status} />
              </div>
              {!(
                resultSubmission.status === SubmissionStatus.NEEDS_REVIEW &&
                !resultSubmission.rejectionReason
              ) && (
                <span className="text-xs font-extrabold text-[#4E1313]/75 tabular-nums">
                  Độ tin cậy AI: {Math.round(resultSubmission.aiConfidence * 100)}%
                </span>
              )}
            </div>

            {resultSubmission.status === SubmissionStatus.NEEDS_REVIEW &&
              !resultSubmission.rejectionReason && (
                <div className="rounded-2xl border-2 border-[#FFA928] bg-[#FFA928]/15 p-4 text-sm text-[#4E1313] space-y-1">
                  <p className="font-black flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                    Đã tiếp nhận minh chứng — Đang chờ Ban Tổ Chức duyệt!
                  </p>
                  <p className="text-xs font-semibold text-[#4E1313]/80 leading-relaxed">
                    Bài nộp của bạn đã được ghi nhận thành công. Ban Tổ Chức sẽ đối chiếu số liệu và cập nhật điểm lên Bảng xếp hạng trong thời gian sớm nhất.
                  </p>
                </div>
              )}

            {resultSubmission.rejectionReason && (
              <div
                className={cn(
                  'rounded-2xl border-2 p-3.5 text-sm font-semibold',
                  resultSubmission.status === SubmissionStatus.NEEDS_REVIEW
                    ? 'border-[#FFA928] bg-[#FFA928]/15 text-[#4E1313]'
                    : 'border-rose-300 bg-rose-50 text-rose-900',
                )}
              >
                <strong>
                  {resultSubmission.status === SubmissionStatus.NEEDS_REVIEW
                    ? 'Cần Admin hậu kiểm: '
                    : 'Lý do từ chối: '}
                </strong>
                {resultSubmission.rejectionReason}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#FFF9F0] border border-[#4E1313]/10 p-3.5">
                <p className="text-xs font-bold text-[#4E1313]/65 flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" /> Thời lượng
                </p>
                <p className="mt-1 text-lg font-black text-[#4E1313] tabular-nums">
                  {formatDuration(resultSubmission.durationMinutes)}
                </p>
              </div>
              <div className="rounded-2xl bg-[#9CE2EB]/35 border border-[#4E1313]/10 p-3.5">
                <p className="text-xs font-bold text-[#4E1313]/65 flex items-center gap-1">
                  <Eye className="h-3.5 w-3.5" /> Lượt xem
                </p>
                <p className="mt-1 text-lg font-black text-[#4E1313] tabular-nums">
                  {formatNumber(resultSubmission.viewsCount)}
                </p>
              </div>
              <div className="rounded-2xl bg-[#FF9EC9]/35 border border-[#4E1313]/10 p-3.5">
                <p className="text-xs font-bold text-[#4E1313]/65 flex items-center gap-1">
                  <Heart className="h-3.5 w-3.5" /> Tương tác
                </p>
                <p className="mt-1 text-lg font-black text-[#4E1313] tabular-nums">
                  {formatNumber(resultSubmission.interactionsCount)}
                </p>
              </div>
              <div className="rounded-2xl bg-[#FFA928]/25 border border-[#4E1313]/10 p-3.5">
                <p className="text-xs font-bold text-[#4E1313]/65 flex items-center gap-1">
                  <Hash className="h-3.5 w-3.5" /> Content / #Hashtag
                </p>
                <p className="mt-1 text-lg font-black text-[#4E1313]">
                  {resultSubmission.hasProjectBranding ? 'Có hiển thị' : 'Chờ đối chiếu'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              {nextOpenSlot ? (
                <Button
                  className="flex-1 bg-[#4E1313] text-[#FFF9F0] hover:bg-[#6A1B1B]"
                  onClick={handleGoNextSlot}
                >
                  Chuyển sang Phiên {nextOpenSlot}
                </Button>
              ) : (
                <Button
                  className="flex-1 bg-[#4E1313] text-[#FFF9F0] hover:bg-[#6A1B1B]"
                  onClick={() => setResultSubmission(null)}
                >
                  Đóng
                </Button>
              )}
              <Link
                href="/my-submissions"
                className={cn(buttonVariants({ variant: 'outline' }), 'flex-1')}
              >
                Xem lịch sử
              </Link>
              <Link
                href="/leaderboard"
                className="inline-flex h-11 w-full items-center justify-center rounded-xl sm:rounded-full bg-[#FFA928] text-sm font-black text-[#4E1313] hover:bg-[#F59A14] transition-colors"
              >
                Xem Bảng xếp hạng
              </Link>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}

function extractAndNormalizeLiveUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Support TikTok/Facebook mobile share text that contains prose + URL
  const explicitUrlMatch = trimmed.match(/https?:\/\/[^\s"'<>]+/i);
  if (explicitUrlMatch?.[0]) {
    return explicitUrlMatch[0].replace(/[.,;!?)]+$/, '');
  }

  // If user typed or pasted a domain without protocol (e.g. "tiktok.com/@abc/live" or "fb.watch/xyz")
  const bareDomainMatch = trimmed.match(
    /(?:www\.)?(?:tiktok\.com|vt\.tiktok\.com|vm\.tiktok\.com|m\.tiktok\.com|facebook\.com|m\.facebook\.com|fb\.watch|fb\.com)\/[^\s"'<>]*/i,
  );
  if (bareDomainMatch?.[0]) {
    return `https://${bareDomainMatch[0].replace(/[.,;!?)]+$/, '')}`;
  }

  if (!/^https?:\/\//i.test(trimmed) && /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/|$)/i.test(trimmed)) {
    return `https://${trimmed}`;
  }

  return trimmed;
}

function detectPlatformFromUrl(url: string): Platform | null {
  const lower = url.toLowerCase();
  if (
    lower.includes('facebook.com') ||
    lower.includes('fb.watch') ||
    lower.includes('fb.com')
  ) {
    return Platform.FACEBOOK;
  }
  if (lower.includes('tiktok.com')) {
    return Platform.TIKTOK;
  }
  return null;
}

export default function SubmitPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <SubmitPageSkeleton />
        </AppShell>
      }
    >
      <SubmitPageContent />
    </Suspense>
  );
}
