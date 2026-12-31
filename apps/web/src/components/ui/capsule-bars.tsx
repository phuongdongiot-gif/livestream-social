'use client';

import { AlertTriangle } from 'lucide-react';
import React from 'react';
import { cn } from '@/utils/cn';

export interface CapsuleBarItem {
  label: string;
  valueText: string;
  /** Fill percentage 0..100 */
  percent: number;
  tone?: 'cool' | 'warm' | 'alert';
}

export interface CapsuleBarsProps {
  items: CapsuleBarItem[];
  className?: string;
}

export function CapsuleBars({ items, className }: CapsuleBarsProps) {
  return (
    <div
      className={cn(
        'grid gap-2.5 items-end',
        items.length === 4 ? 'grid-cols-4' : 'grid-cols-5',
        className,
      )}
    >
      {items.map((item) => {
        const clamped = Math.max(10, Math.min(100, item.percent));
        const isAlert = item.tone === 'alert';
        const isWarm = item.tone === 'warm';

        return (
          <div
            key={item.label}
            className="flex flex-col items-center gap-1.5 text-center"
          >
            <span className="rounded-md bg-slate-900/5 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 tabular-nums whitespace-nowrap">
              {item.valueText}
            </span>

            <div className="relative flex h-24 w-full max-w-[40px] flex-col justify-end overflow-hidden rounded-xl bg-hatched border border-slate-900/5">
              {isAlert && (
                <div className="mx-auto mb-1.5 flex h-6 w-6 items-center justify-center rounded-md bg-[#F05A28] text-white shadow-xs">
                  <AlertTriangle className="h-3.5 w-3.5" />
                </div>
              )}
              <div
                style={{ height: `${clamped}%` }}
                className={cn(
                  'w-full rounded-t-lg transition-all duration-500',
                  isAlert || isWarm
                    ? 'bg-gradient-to-t from-[#F2A68C] via-[#F4B99D] to-[#F7D1BE]'
                    : 'bg-gradient-to-t from-[#6FA6B7] via-[#8DBAC6] to-[#B7D6DE]',
                )}
              />
            </div>

            <span className="text-[10px] font-semibold text-slate-600 leading-tight line-clamp-1">
              {item.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
