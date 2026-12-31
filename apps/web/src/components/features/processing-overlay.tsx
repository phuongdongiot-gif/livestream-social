'use client';

import { CheckCircle2, ImagePlus, Loader2 } from 'lucide-react';
import React from 'react';
import { SegmentedProgress } from '@/components/ui/segmented-progress';
import { cn } from '@/utils/cn';

const STEPS = [
  {
    title: '1. Tải ảnh minh chứng lên hệ thống',
    desc: 'Kiểm tra định dạng và tính mã chống trùng lặp pHash',
  },
  {
    title: '2. AI Vision đang đọc số liệu LIVE',
    desc: 'Trích xuất thời lượng, lượt xem, tương tác và banner dự án',
  },
  {
    title: '3. Đối chiếu thể lệ cuộc thi',
    desc: 'Kiểm tra mốc 90 phút, hạn 24 giờ và giới hạn 3 phiên/ngày',
  },
];

export interface ProcessingOverlayProps {
  open: boolean;
  stepIndex: number;
  uploadPercent?: number;
}

export function ProcessingOverlay({
  open,
  stepIndex,
  uploadPercent = 0,
}: ProcessingOverlayProps) {
  if (!open) return null;

  const overallPercent =
    stepIndex === 0
      ? Math.max(12, Math.round(uploadPercent * 0.45))
      : stepIndex === 1
        ? 72
        : 95;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141918]/65 p-4 backdrop-blur-md"
      role="status"
      aria-live="polite"
    >
      <div className="w-full max-w-md rounded-2xl sm:rounded-[26px] glass-surface-strong p-5 sm:p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F05A28]/12 text-[#F05A28]">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">
                Hệ thống AI đang chấm bài
              </h3>
              <p className="text-xs text-slate-500">
                Vui lòng chờ trong giây lát...
              </p>
            </div>
          </div>
          <span className="text-sm font-extrabold text-[#F05A28] tabular-nums">
            {overallPercent}%
          </span>
        </div>

        <SegmentedProgress value={overallPercent} segments={24} />

        <div className="space-y-2.5">
          {STEPS.map((step, idx) => {
            const done = idx < stepIndex;
            const active = idx === stepIndex;
            return (
              <div
                key={step.title}
                className={cn(
                  'flex items-start gap-3 rounded-2xl border p-3 transition-all',
                  active
                    ? 'border-[#F05A28]/40 bg-[#F05A28]/6'
                    : done
                      ? 'border-emerald-500/30 bg-emerald-500/8'
                      : 'border-slate-900/10 bg-white/50 opacity-60',
                )}
              >
                <div className="mt-0.5 shrink-0">
                  {done ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  ) : active ? (
                    <Loader2 className="h-5 w-5 animate-spin text-[#F05A28]" />
                  ) : (
                    <ImagePlus className="h-5 w-5 text-slate-400" />
                  )}
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {step.title}
                  </p>
                  <p className="text-xs text-slate-500">{step.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
