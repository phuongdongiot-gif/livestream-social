import React from 'react';
import { cn } from '@/utils/cn';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: 'admin' | 'contestant';
}

export function Skeleton({
  className,
  tone = 'admin',
  ...props
}: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'skeleton-shimmer rounded-2xl',
        tone === 'contestant' ? 'bg-[#4E1313]/[0.08]' : 'bg-slate-900/[0.07]',
        className,
      )}
      {...props}
    />
  );
}
