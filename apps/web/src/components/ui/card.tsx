import * as React from 'react';
import { cn } from '@/utils/cn';

export interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'frosted' | 'strong' | 'sage' | 'solid';
}

export function GlassCard({
  className,
  variant = 'frosted',
  ...props
}: GlassCardProps) {
  return (
    <div
      className={cn(
        'rounded-2xl sm:rounded-[24px] transition-all',
        variant === 'frosted' && 'glass-surface text-slate-900',
        variant === 'strong' && 'glass-surface-strong text-slate-900',
        variant === 'sage' && 'sage-surface text-white',
        variant === 'solid' && 'border border-slate-200/80 bg-white text-slate-900 shadow-sm',
        className,
      )}
      {...props}
    />
  );
}

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <GlassCard variant="frosted" className={className} {...props} />;
}

export function CardHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('flex flex-col gap-1.5 px-5 pt-5 pb-0 sm:px-6 sm:pt-6', className)}
      {...props}
    />
  );
}

export function CardTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2
      className={cn('text-lg font-bold tracking-tight text-slate-900', className)}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('text-sm text-slate-500', className)} {...props} />;
}

export function CardContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-5 sm:p-6', className)} {...props} />;
}
