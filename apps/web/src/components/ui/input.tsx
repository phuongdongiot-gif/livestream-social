import * as React from 'react';
import { cn } from '@/utils/cn';

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      'flex h-11 w-full rounded-xl sm:rounded-2xl border border-slate-300/80 bg-white/85 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 backdrop-blur-xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F05A28]/60 focus-visible:border-[#F05A28] disabled:cursor-not-allowed disabled:opacity-50',
      className,
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export function Label({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn('text-sm font-semibold text-slate-700 leading-none', className)}
      {...props}
    />
  );
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        'flex min-h-[88px] w-full rounded-xl sm:rounded-2xl border border-slate-300/80 bg-white/85 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 backdrop-blur-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F05A28]/60 focus-visible:border-[#F05A28] disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}
