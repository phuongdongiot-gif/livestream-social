import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '@/utils/cn';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors whitespace-nowrap',
  {
    variants: {
      variant: {
        default: 'bg-[#171C1B]/10 text-[#171C1B]',
        signal: 'bg-[#F05A28] text-white',
        sage: 'bg-[#3F4C2F] text-[#E9F5D0]',
        success: 'bg-emerald-500/15 text-emerald-800 ring-1 ring-inset ring-emerald-600/25',
        warning: 'bg-amber-500/15 text-amber-900 ring-1 ring-inset ring-amber-600/25',
        destructive: 'bg-[#F05A28]/15 text-[#B9380F] ring-1 ring-inset ring-[#F05A28]/30',
        secondary: 'bg-slate-900/5 text-slate-700 ring-1 ring-inset ring-slate-900/10',
        facebook: 'bg-sky-500/15 text-sky-800 ring-1 ring-inset ring-sky-600/20',
        tiktok: 'bg-rose-500/15 text-rose-800 ring-1 ring-inset ring-rose-600/20',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
