'use client';

import React from 'react';
import { cn } from '@/utils/cn';

export interface RadialGaugeProps {
  /** Value 0..100 */
  value: number;
  label?: string;
  unit?: string;
  actionLabel?: string;
  onAction?: () => void;
  size?: number;
  className?: string;
}

export function RadialGauge({
  value,
  label = 'Tỷ lệ đạt',
  unit = '%',
  actionLabel,
  onAction,
  size = 148,
  className,
}: RadialGaugeProps) {
  const clamped = Math.max(0, Math.min(100, value));
  const ticks = 32;
  const filledTicks = Math.round((clamped / 100) * ticks);
  const center = size / 2;
  const outerR = size / 2 - 6;
  const innerR = size / 2 - 18;

  return (
    <div className={cn('relative inline-flex flex-col items-center', className)}>
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="overflow-visible"
          aria-label={`${label}: ${clamped}${unit}`}
        >
          {/* Soft frosted dial plate */}
          <circle
            cx={center}
            cy={center}
            r={outerR + 2}
            fill="rgba(20, 25, 24, 0.05)"
          />
          <circle
            cx={center}
            cy={center}
            r={innerR - 4}
            fill="rgba(255, 255, 255, 0.9)"
          />

          {/* Radial tick ring spanning 240 degrees (-210deg to +30deg) */}
          {Array.from({ length: ticks }).map((_, idx) => {
            const angleDeg = -210 + (idx / (ticks - 1)) * 240;
            const angleRad = (angleDeg * Math.PI) / 180;
            const x1 = center + Math.cos(angleRad) * (innerR + 1);
            const y1 = center + Math.sin(angleRad) * (innerR + 1);
            const x2 = center + Math.cos(angleRad) * (outerR - 2);
            const y2 = center + Math.sin(angleRad) * (outerR - 2);
            const active = idx < filledTicks;

            return (
              <line
                key={idx}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={active ? '#F05A28' : 'rgba(20, 25, 24, 0.16)'}
                strokeWidth={idx % 4 === 0 ? 2.4 : 1.5}
                strokeLinecap="round"
              />
            );
          })}
        </svg>

        {/* Center Readout */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            {label}
          </span>
          <span className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-950 tabular-nums leading-none">
            {Math.round(clamped)}
            <span className="text-sm font-bold text-slate-500 ml-0.5">
              {unit}
            </span>
          </span>
        </div>
      </div>

      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="-mt-4 relative z-10 inline-flex h-8 items-center justify-center rounded-full bg-[#3F4C2F] px-4 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#303B23]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
