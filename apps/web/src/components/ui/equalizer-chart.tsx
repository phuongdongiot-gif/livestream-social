'use client';

import React, { useState } from 'react';
import { cn } from '@/utils/cn';

export interface EqualizerDataPoint {
  label: string;
  primary: number; // e.g., approved
  secondary: number; // e.g., total
}

export interface EqualizerChartProps {
  data: EqualizerDataPoint[];
  primaryLabel?: string;
  secondaryLabel?: string;
  className?: string;
}

export function EqualizerChart({
  data,
  primaryLabel = 'Hợp lệ',
  secondaryLabel = 'Tổng nộp',
  className,
}: EqualizerChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.primary, d.secondary)),
  );

  const activePoint = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {/* Hover Readout */}
      <div className="flex items-center justify-between text-[11px] text-white/75 min-h-[18px]">
        <span>
          {activePoint
            ? `Ngày ${activePoint.label}: ${activePoint.primary} ${primaryLabel.toLowerCase()} / ${activePoint.secondary} ${secondaryLabel.toLowerCase()}`
            : `Đỉnh cao nhất: ${maxVal} phiên/ngày`}
        </span>
        <span className="tabular-nums font-semibold text-[#B9F34C]">
          {data.reduce((sum, d) => sum + d.primary, 0)} {primaryLabel.toLowerCase()}
        </span>
      </div>

      {/* Equalizer Pill Bars */}
      <div className="flex h-32 items-center justify-between gap-1.5 px-1">
        {data.map((point, idx) => {
          const secHeightPct = Math.max(
            14,
            Math.round((point.secondary / maxVal) * 100),
          );
          const priHeightPct =
            point.primary > 0
              ? Math.max(18, Math.round((point.primary / maxVal) * 100))
              : 0;
          const isHovered = hoveredIdx === idx;

          return (
            <button
              key={point.label}
              type="button"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onFocus={() => setHoveredIdx(idx)}
              onBlur={() => setHoveredIdx(null)}
              aria-label={`Ngày ${point.label}: ${point.primary} hợp lệ trên ${point.secondary} tổng nộp`}
              className="group relative flex h-full flex-1 flex-col items-center justify-center focus:outline-none"
            >
              {/* Background Total Pill */}
              <div
                style={{ height: `${secHeightPct}%` }}
                className={cn(
                  'relative flex w-[6px] sm:w-[7px] items-center justify-center rounded-full bg-white/35 transition-all duration-300',
                  isHovered && 'bg-white/60 scale-x-125',
                )}
              >
                {/* Foreground Approved Lime Pill */}
                {priHeightPct > 0 && (
                  <span
                    style={{ height: `${Math.min(100, (priHeightPct / secHeightPct) * 100)}%` }}
                    className="w-full rounded-full bg-[#B9F34C] shadow-[0_0_10px_rgba(185,243,76,0.45)]"
                  />
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-5 text-[11px] font-medium text-white/85">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#B9F34C]" />
          {primaryLabel}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-white/55" />
          {secondaryLabel}
        </span>
      </div>
    </div>
  );
}
