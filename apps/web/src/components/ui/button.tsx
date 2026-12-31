import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '@/utils/cn';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl sm:rounded-full text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F05A28] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]',
  {
    variants: {
      variant: {
        default:
          'bg-[#171C1B] text-white shadow-sm hover:bg-[#27302E]',
        signal:
          'bg-[#F05A28] text-white shadow-sm hover:bg-[#D84B1B]',
        sage:
          'bg-[#3F4C2F] text-white shadow-sm hover:bg-[#313C24]',
        success:
          'bg-emerald-600 text-white shadow-sm hover:bg-emerald-700',
        destructive:
          'bg-rose-600 text-white shadow-sm hover:bg-rose-700',
        outline:
          'border border-slate-300/80 bg-white/80 text-slate-900 backdrop-blur-md hover:bg-white',
        glass:
          'glass-surface text-slate-900 hover:bg-white/95',
        secondary:
          'bg-slate-200/75 text-slate-900 hover:bg-slate-200',
        ghost:
          'text-slate-700 hover:bg-white/60 hover:text-slate-950',
        link:
          'text-[#F05A28] underline-offset-4 hover:underline rounded-none',
      },
      size: {
        default: 'h-11 px-5 py-2.5',
        sm: 'h-9 px-4 text-xs',
        lg: 'h-12 px-6 text-sm',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  ),
);
Button.displayName = 'Button';
