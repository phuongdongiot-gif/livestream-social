'use client';

import {
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Megaphone,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AdminOverviewDto,
  DEFAULT_CONTEST_NAME,
  DEFAULT_DURATION_AWARD_VND,
  DEFAULT_MIN_DURATION_MINUTES,
  DEFAULT_PROJECT_NAME,
  DEFAULT_REWARD_PER_SESSION_VND,
  DEFAULT_TOTAL_PRIZE_POOL_VND,
  LeaderboardEntryDto,
  PublicContestConfigDto,
} from 'shared';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import {
  useLeaderboardQuery,
  usePublicContestConfigQuery,
} from '@/hooks/queries/use-leaderboard';
import { cn } from '@/utils/cn';
import { formatCompactVnd, formatNumber, formatVnd } from '@/utils/format';

function getTodayVnLabel(): { displayDate: string; fileDate: string } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  const d = get('day');
  const m = get('month');
  const y = get('year');
  return { displayDate: `${d}/${m}/${y}`, fileDate: `${y}-${m}-${d}` };
}

function formatHoursShort(minutes: number): string {
  const h = minutes / 60;
  return `${h.toLocaleString('vi-VN', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} giờ`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function renderRecapPosterCanvas(
  canvas: HTMLCanvasElement,
  params: {
    contestName: string;
    projectName: string;
    displayDate: string;
    scopeLabel: string;
    rewardPerSession: number;
    totalPrizePool: number;
    durationAward: number;
    minDuration: number;
    approvedSessions: number;
    totalHours: number;
    disbursedVnd: number;
    top5: LeaderboardEntryDto[];
  },
) {
  const W = 1080;
  const H = 1350;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const fontStack =
    '"Be Vietnam Pro", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

  // Background warm cream gradient
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, '#FFF9F0');
  bgGrad.addColorStop(0.55, '#FFF3DF');
  bgGrad.addColorStop(1, '#FDECEF');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative pastel circles
  ctx.fillStyle = 'rgba(255, 169, 40, 0.16)';
  ctx.beginPath();
  ctx.arc(980, 120, 220, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(156, 226, 235, 0.25)';
  ctx.beginPath();
  ctx.arc(90, 1230, 210, 0, Math.PI * 2);
  ctx.fill();

  // Header Espresso Banner
  drawRoundedRect(ctx, 56, 54, W - 112, 220, 32);
  ctx.fillStyle = '#4E1313';
  ctx.fill();

  // Top pill inside banner
  drawRoundedRect(ctx, 92, 86, 360, 44, 22);
  ctx.fillStyle = '#FFA928';
  ctx.fill();
  ctx.fillStyle = '#4E1313';
  ctx.font = `900 20px ${fontStack}`;
  ctx.fillText(`BẢNG TIN 19H00 • ${params.displayDate}`, 116, 115);

  // Scope pill on right
  drawRoundedRect(ctx, W - 340, 86, 248, 44, 22);
  ctx.fillStyle = '#9CE2EB';
  ctx.fill();
  ctx.fillStyle = '#4E1313';
  ctx.font = `800 19px ${fontStack}`;
  ctx.textAlign = 'center';
  ctx.fillText(params.scopeLabel.toUpperCase(), W - 216, 115);
  ctx.textAlign = 'left';

  // Contest title
  ctx.fillStyle = '#FFF9F0';
  ctx.font = `900 42px ${fontStack}`;
  const titleText = params.contestName.toUpperCase();
  ctx.fillText(titleText.slice(0, 34), 92, 188);

  ctx.fillStyle = 'rgba(255, 249, 240, 0.85)';
  ctx.font = `700 22px ${fontStack}`;
  ctx.fillText(
    `Dự án ${params.projectName}  •  ${formatVnd(params.rewardPerSession)}/phiên hợp lệ  •  Tổng giải ${formatCompactVnd(params.totalPrizePool)}`,
    92,
    234,
  );

  // 4 KPI Boxes Row
  const kpis = [
    {
      label: 'PHIÊN HỢP LỆ',
      value: formatNumber(params.approvedSessions),
      bg: '#D9F7C6',
      fg: '#162914',
    },
    {
      label: 'TỔNG GIỜ LIVE',
      value: `${params.totalHours.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}h`,
      bg: '#C8E7FC',
      fg: '#102231',
    },
    {
      label: 'THƯỞNG PHIÊN',
      value: formatCompactVnd(params.disbursedVnd),
      bg: '#FFE5B4',
      fg: '#4E1313',
    },
    {
      label: 'GIẢI THỜI LƯỢNG',
      value: formatCompactVnd(params.durationAward),
      bg: '#FDE2EB',
      fg: '#4E1313',
    },
  ];

  const cardGap = 20;
  const cardW = (W - 112 - cardGap * 3) / 4;
  kpis.forEach((k, idx) => {
    const x = 56 + idx * (cardW + cardGap);
    const y = 304;
    drawRoundedRect(ctx, x, y, cardW, 132, 24);
    ctx.fillStyle = k.bg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(78,19,19,0.12)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = k.fg;
    ctx.font = `800 16px ${fontStack}`;
    ctx.fillText(k.label, x + 22, y + 44);

    ctx.font = `900 36px ${fontStack}`;
    ctx.fillText(k.value, x + 22, y + 100);
  });

  // Top 5 Section Container
  drawRoundedRect(ctx, 56, 466, W - 112, 706, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = 'rgba(78,19,19,0.1)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#4E1313';
  ctx.font = `900 28px ${fontStack}`;
  ctx.fillText(
    `TOP DẪN ĐẦU GIẢI THỜI LƯỢNG (${formatCompactVnd(params.durationAward)})`,
    92,
    526,
  );
  ctx.fillStyle = 'rgba(78,19,19,0.65)';
  ctx.font = `600 19px ${fontStack}`;
  ctx.fillText(
    'Xếp hạng theo tổng giờ LIVE hợp lệ (chỉ tính phiên đã duyệt ≥ ' +
      params.minDuration +
      ' phút)',
    92,
    560,
  );

  if (params.top5.length === 0) {
    ctx.fillStyle = 'rgba(78,19,19,0.5)';
    ctx.font = `700 26px ${fontStack}`;
    ctx.textAlign = 'center';
    ctx.fillText('Chưa có phiên hợp lệ nào trong kỳ này — Hãy lên LIVE ngay!', W / 2, 830);
    ctx.textAlign = 'left';
  } else {
    const medalBgs = ['#FFA928', '#FF9EC9', '#9CE2EB', '#F1F5F9', '#F1F5F9'];
    const rowBgs = ['#FFF8EB', '#FFF3F8', '#F0FBFC', '#F8FAFC', '#F8FAFC'];
    params.top5.slice(0, 5).forEach((entry, idx) => {
      const y = 596 + idx * 108;
      drawRoundedRect(ctx, 88, y, W - 176, 92, 20);
      ctx.fillStyle = rowBgs[idx] || '#F8FAFC';
      ctx.fill();
      ctx.strokeStyle = 'rgba(78,19,19,0.08)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Rank badge
      drawRoundedRect(ctx, 108, y + 18, 56, 56, 16);
      ctx.fillStyle = medalBgs[idx] || '#E2E8F0';
      ctx.fill();
      ctx.fillStyle = '#4E1313';
      ctx.font = `900 24px ${fontStack}`;
      ctx.textAlign = 'center';
      ctx.fillText(`#${entry.rank}`, 136, y + 54);
      ctx.textAlign = 'left';

      // Name & code
      ctx.fillStyle = '#4E1313';
      ctx.font = `900 24px ${fontStack}`;
      const displayName =
        entry.fullName.length > 26
          ? `${entry.fullName.slice(0, 25)}…`
          : entry.fullName;
      ctx.fillText(displayName, 184, y + 43);

      ctx.fillStyle = 'rgba(78,19,19,0.68)';
      ctx.font = `700 18px ${fontStack}`;
      const subText = `${entry.employeeCode ? `${entry.employeeCode} • ` : ''}${entry.approvedSessions} phiên hợp lệ • ${formatNumber(entry.totalViews)} views`;
      ctx.fillText(subText, 184, y + 73);

      // Right side: Hours + Payout
      ctx.textAlign = 'right';
      ctx.fillStyle = '#4E1313';
      ctx.font = `900 28px ${fontStack}`;
      ctx.fillText(formatHoursShort(entry.totalDurationMinutes), W - 114, y + 44);

      const payout =
        entry.estimatedRewardVnd ??
        entry.approvedSessions * params.rewardPerSession;
      ctx.fillStyle = '#15803D';
      ctx.font = `800 19px ${fontStack}`;
      ctx.fillText(`+${formatVnd(payout)}`, W - 114, y + 74);
      ctx.textAlign = 'left';
    });
  }

  // Footer Bar
  drawRoundedRect(ctx, 56, 1204, W - 112, 92, 24);
  ctx.fillStyle = '#FFA928';
  ctx.fill();
  ctx.fillStyle = '#4E1313';
  ctx.font = `900 24px ${fontStack}`;
  ctx.textAlign = 'center';
  ctx.fillText(
    `LÊN SÓNG TRƯA & TỐI NGAY — NHẬN ${formatVnd(params.rewardPerSession)}/PHIÊN HỢP LỆ!`,
    W / 2,
    1259,
  );
  ctx.textAlign = 'left';
}

export function DailyRecapModal({
  open,
  onClose,
  overview,
}: {
  open: boolean;
  onClose: () => void;
  overview?: AdminOverviewDto | null;
}) {
  const [scope, setScope] = useState<'all' | 'day'>('all');
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const { data: publicConfig } = usePublicContestConfigQuery();
  const { data: leaderboard = [] } = useLeaderboardQuery({
    period: scope,
    sortBy: 'duration',
  });

  const cfg: Partial<PublicContestConfigDto> = publicConfig ?? {};
  const contestName = cfg.contestName || DEFAULT_CONTEST_NAME;
  const projectName = cfg.projectName || DEFAULT_PROJECT_NAME;
  const rewardPerSession =
    cfg.rewardPerSessionVnd ??
    overview?.rewardPerSessionVnd ??
    DEFAULT_REWARD_PER_SESSION_VND;
  const totalPrizePool =
    cfg.totalPrizePoolVnd ??
    overview?.totalPrizePoolVnd ??
    DEFAULT_TOTAL_PRIZE_POOL_VND;
  const durationAward = cfg.durationAwardVnd ?? DEFAULT_DURATION_AWARD_VND;
  const minDuration = cfg.minDurationMinutes ?? DEFAULT_MIN_DURATION_MINUTES;

  const { displayDate, fileDate } = useMemo(() => getTodayVnLabel(), []);

  const top5 = useMemo(() => leaderboard.slice(0, 5), [leaderboard]);
  const totalSessionsInScope = useMemo(
    () =>
      scope === 'all' && overview
        ? overview.approvedCount
        : leaderboard.reduce((s, e) => s + e.approvedSessions, 0),
    [scope, overview, leaderboard],
  );
  const totalHoursInScope = useMemo(
    () =>
      Number(
        (
          leaderboard.reduce((s, e) => s + e.totalDurationMinutes, 0) / 60
        ).toFixed(1),
      ),
    [leaderboard],
  );
  const disbursedInScope = totalSessionsInScope * rewardPerSession;
  const scopeLabel = scope === 'day' ? 'Hôm nay' : 'Toàn cuộc thi';

  const zaloMessage = useMemo(() => {
    const lines: string[] = [
      `🔥 CẬP NHẬT KẾT QUẢ 19H00 (${displayDate}) — ${contestName.toUpperCase()} 🔥`,
      `📌 Phạm vi: ${scopeLabel} | Dự án: ${projectName}`,
      `────────────────────────`,
      `✅ Tổng phiên LIVE hợp lệ: ${formatNumber(totalSessionsInScope)} phiên`,
      `⏱️ Tổng thời lượng LIVE: ${totalHoursInScope.toLocaleString('vi-VN')} giờ`,
      `💰 Thưởng phiên đã ghi nhận (${formatVnd(rewardPerSession)}/phiên): ${formatVnd(disbursedInScope)}`,
      `🎁 Tổng quỹ giải thưởng: ${formatVnd(totalPrizePool)} (Giải Thời lượng: ${formatVnd(durationAward)})`,
      ``,
      `🏆 TOP DẪN ĐẦU GIẢI THỜI LƯỢNG (${formatCompactVnd(durationAward)}):`,
    ];

    if (top5.length === 0) {
      lines.push(
        `Chưa có phiên hợp lệ nào — Anh/chị Sales bật LIVE ngay tối nay để lên Top 1 nhé!`,
      );
    } else {
      const icons = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
      top5.forEach((e, idx) => {
        const payout =
          e.estimatedRewardVnd ?? e.approvedSessions * rewardPerSession;
        lines.push(
          `${icons[idx]} ${e.fullName}${e.employeeCode ? ` (${e.employeeCode})` : ''} — ${formatHoursShort(e.totalDurationMinutes)} • ${e.approvedSessions} phiên • +${formatVnd(payout)}`,
        );
      });
    }

    lines.push(
      ``,
      `📣 Anh/chị Sales tích cực lên LIVE khung trưa & tối (≥ ${minDuration} phút/phiên, tối đa 3 phiên/ngày) và nộp link + 2 ảnh trên Web ngay sau khi LIVE nhé!`,
    );

    return lines.join('\n');
  }, [
    displayDate,
    contestName,
    scopeLabel,
    projectName,
    totalSessionsInScope,
    totalHoursInScope,
    rewardPerSession,
    disbursedInScope,
    totalPrizePool,
    durationAward,
    top5,
    minDuration,
  ]);

  useEffect(() => {
    if (!open) return;
    const raf = window.requestAnimationFrame(() => {
      if (!canvasRef.current) return;
      renderRecapPosterCanvas(canvasRef.current, {
        contestName,
        projectName,
        displayDate,
        scopeLabel,
        rewardPerSession,
        totalPrizePool,
        durationAward,
        minDuration,
        approvedSessions: totalSessionsInScope,
        totalHours: totalHoursInScope,
        disbursedVnd: disbursedInScope,
        top5,
      });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [
    open,
    contestName,
    projectName,
    displayDate,
    scopeLabel,
    rewardPerSession,
    totalPrizePool,
    durationAward,
    minDuration,
    totalSessionsInScope,
    totalHoursInScope,
    disbursedInScope,
    top5,
  ]);

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(zaloMessage);
      setCopied(true);
      toast.success('Đã sao chép bảng tin 19h! Dán gửi ngay vào Group Zalo.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Không thể copy tự động. Hãy chọn và copy thủ công bên dưới.');
    }
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `bang-tin-19h-${scope}-${fileDate}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast.success('Đã tải ảnh Bảng tin 19h sắc nét (1080×1350px)!');
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Tạo Bảng tin 19h00 gửi Group Sales"
      description="1 chạm sao chép tin nhắn Zalo hoặc tải ảnh Bảng xếp hạng 1080×1350px sắc nét để đẩy tinh thần đội ngũ mỗi tối."
      maxWidthClass="max-w-4xl"
    >
      <div className="space-y-4">
        {/* Scope Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            {[
              { id: 'all' as const, label: 'Toàn cuộc thi' },
              { id: 'day' as const, label: 'Hôm nay (UTC+7)' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setScope(opt.id)}
                className={cn(
                  'rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer',
                  scope === opt.id
                    ? 'bg-[#111318] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-950',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleCopyText()}
              className="flex-1 sm:flex-initial h-10 text-xs font-bold"
              data-testid="copy-recap-zalo-btn"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  Đã copy tin nhắn
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copy tin nhắn Zalo
                </>
              )}
            </Button>
            <Button
              type="button"
              onClick={handleDownloadPng}
              className="flex-1 sm:flex-initial h-10 bg-[#111318] text-white text-xs font-bold hover:bg-slate-800"
              data-testid="download-recap-png-btn"
            >
              <Download className="h-4 w-4" />
              Tải ảnh PNG (1080×1350)
            </Button>
          </div>
        </div>

        {/* 2-Column Live Preview: Left PNG Poster Canvas, Right Editable/Copyable Zalo Message */}
        <div className="grid gap-4 lg:grid-cols-12 items-start">
          <div className="lg:col-span-6 space-y-2">
            <p className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
              <ImageIcon className="h-3.5 w-3.5 text-amber-600" />
              Xem trước ảnh gửi Group (1080×1350px)
            </p>
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-sm">
              <canvas
                ref={canvasRef}
                className="w-full h-auto block"
                aria-label="Xem trước ảnh bảng tin 19h"
              />
            </div>
          </div>

          <div className="lg:col-span-6 space-y-2">
            <p className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
              <Megaphone className="h-3.5 w-3.5 text-indigo-600" />
              Nội dung tin nhắn tổng kết 19h (Zalo / Telegram)
            </p>
            <textarea
              readOnly
              value={zaloMessage}
              rows={16}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50/90 p-3.5 text-xs font-medium text-slate-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#111318]/20"
            />
          </div>
        </div>
      </div>
    </Modal>
  );
}
