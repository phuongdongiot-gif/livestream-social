'use client';

import { motion } from 'framer-motion';
import React from 'react';
import { cn } from '@/utils/cn';

export interface SegmentedProgressProps {
  /** Progress percentage between 0 and 100 */
  value: number;
  /** Number of vertical tick segments */
  segments?: number;
  /** Color tone for filled ticks */
  tone?: 'signal' | 'sage' | 'emerald' | 'espresso';
  className?: string;
  label?: string;
}

export function SegmentedProgress({
  value,
  segments = 28,
  tone = 'signal',
  className,
  label,
}: SegmentedProgressProps) {
  const clamped = Math.max(0, Math.min(100, value));
  const activeCount = Math.round((clamped / 100) * segments);

  const activeColor =
    tone === 'signal'
      ? 'bg-[#F05A28]'
      : tone === 'emerald'
        ? 'bg-emerald-600'
        : tone === 'espresso'
          ? 'bg-[#4E1313]'
          : 'bg-[#3F4C2F]';

  return (
    <div
      className={cn('w-full', className)}
      role="progressbar"
      aria-label={label || 'Tiến độ hoàn thành'}
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className="flex items-center gap-[4px] sm:gap-[5px]">
        {Array.from({ length: segments }).map((_, index) => {
          const isFilled = index < activeCount;
          return (
            <motion.span
              key={index}
              initial={{ scaleY: 0.4, opacity: 0.5 }}
              animate={{ scaleY: 1, opacity: 1 }}
              transition={{ delay: index * 0.012, duration: 0.25 }}
              className={cn(
                'h-5 flex-1 rounded-[3px] transition-colors duration-300',
                isFilled ? activeColor : 'bg-slate-900/15',
              )}
            />
          );
        })}
      </div>
    </div>
  );
}
