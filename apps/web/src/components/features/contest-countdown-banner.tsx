'use client';

import { CalendarClock, Flame, Lock, Timer } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import type { PublicContestConfigDto } from 'shared';
import { cn } from '@/utils/cn';
import { formatVnDateTime } from '@/utils/date';

export type ContestWindowPhase = 'NO_SCHEDULE' | 'UPCOMING' | 'ACTIVE' | 'ENDED';

export function getContestWindowState(
  config?: Pick<
    PublicContestConfigDto,
    'contestStartAt' | 'contestEndAt' | 'enforceContestWindow'
  > | null,
  nowMs = Date.now(),
): {
  phase: ContestWindowPhase;
  remainingMs: number;
  isLockedForSubmit: boolean;
} {
  if (!config?.contestStartAt && !config?.contestEndAt) {
    return { phase: 'NO_SCHEDULE', remainingMs: 0, isLockedForSubmit: false };
  }

  const startMs = config.contestStartAt
    ? new Date(config.contestStartAt).getTime()
    : null;
  const endMs = config.contestEndAt
    ? new Date(config.contestEndAt).getTime()
    : null;

  if (startMs && !Number.isNaN(startMs) && nowMs < startMs) {
    return {
      phase: 'UPCOMING',
      remainingMs: startMs - nowMs,
      isLockedForSubmit: Boolean(config.enforceContestWindow),
    };
  }
  if (endMs && !Number.isNaN(endMs) && nowMs > endMs) {
    return {
      phase: 'ENDED',
      remainingMs: 0,
      isLockedForSubmit: Boolean(config.enforceContestWindow),
    };
  }
  return {
    phase: 'ACTIVE',
    remainingMs: endMs && !Number.isNaN(endMs) ? Math.max(0, endMs - nowMs) : 0,
    isLockedForSubmit: false,
  };
}

function splitDuration(ms: number) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86_400);
  const hours = Math.floor((totalSec % 86_400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds };
}

export function ContestCountdownBanner({
  config,
  compact = false,
  className,
}: {
  config?: PublicContestConfigDto | null;
  compact?: boolean;
  className?: string;
}) {
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  if (!config?.contestStartAt && !config?.contestEndAt) {
    return null;
  }

  const state = getContestWindowState(config, nowMs ?? Date.now());
  const parts = splitDuration(state.remainingMs);

  const isEnded = state.phase === 'ENDED';
  const isUpcoming = state.phase === 'UPCOMING';

  return (
    <div
      data-testid="contest-countdown-banner"
      className={cn(
        'rounded-2xl border-2 px-4 py-3 flex flex-wrap items-center justify-between gap-3',
        isEnded
          ? 'border-rose-300 bg-rose-50 text-rose-950'
          : isUpcoming
            ? 'border-sky-300 bg-sky-50 text-sky-950'
            : 'border-[#4E1313]/15 bg-[#4E1313] text-[#FFF9F0]',
        className,
      )}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
            isEnded
              ? 'bg-rose-200 text-rose-900'
              : isUpcoming
                ? 'bg-sky-200 text-sky-900'
                : 'bg-[#FFA928] text-[#4E1313]',
          )}
        >
          {isEnded ? (
            <Lock className="h-4 w-4" />
          ) : isUpcoming ? (
            <CalendarClock className="h-4 w-4" />
          ) : (
            <Flame className="h-4 w-4" />
          )}
        </span>
        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-black leading-tight">
            {isEnded
              ? `${config.contestName} đã kết thúc thời gian thi`
              : isUpcoming
                ? `${config.contestName} sắp mở cổng nhận bài`
                : `${config.contestName} đang diễn ra`}
          </p>
          {!compact && (
            <p className="text-[11px] font-semibold opacity-80 mt-0.5 tabular-nums">
              {config.contestStartAt
                ? `Từ ${formatVnDateTime(config.contestStartAt)}`
                : 'Đang mở'}
              {config.contestEndAt
                ? ` → ${formatVnDateTime(config.contestEndAt)} (UTC+7)`
                : ''}
            </p>
          )}
        </div>
      </div>

      {!isEnded && state.remainingMs > 0 && nowMs !== null && (
        <div className="flex items-center gap-1.5 shrink-0">
          <Timer className="h-3.5 w-3.5 opacity-80 hidden sm:block" />
          {[
            { val: parts.days, label: 'ngày' },
            { val: parts.hours, label: 'giờ' },
            { val: parts.minutes, label: 'phút' },
            { val: parts.seconds, label: 'giây' },
          ].map((u) => (
            <div
              key={u.label}
              className={cn(
                'min-w-[44px] rounded-xl px-2 py-1 text-center tabular-nums',
                isUpcoming
                  ? 'bg-white text-sky-950 border border-sky-200'
                  : 'bg-[#FFF9F0]/12 text-[#FFF9F0]',
              )}
            >
              <p className="text-xs sm:text-sm font-black leading-none">
                {String(u.val).padStart(2, '0')}
              </p>
              <p className="text-[9px] font-bold uppercase opacity-75 mt-0.5">
                {u.label}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
