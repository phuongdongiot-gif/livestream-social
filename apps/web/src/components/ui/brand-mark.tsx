import React from 'react';
import { cn } from '@/utils/cn';

export interface BrandMarkProps {
  variant?: 'contestant' | 'admin';
  className?: string;
}

/**
 * Unified broadcast-play emblem matching the site favicon (icon.svg).
 */
export function BrandMark({
  variant = 'contestant',
  className,
}: BrandMarkProps) {
  const isAdmin = variant === 'admin';

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn('h-9 w-9 shrink-0', className)}
    >
      <rect
        x="2.5"
        y="2.5"
        width="59"
        height="59"
        rx="17.5"
        fill={isAdmin ? '#111318' : '#FFA928'}
        stroke={isAdmin ? '#111318' : '#4E1313'}
        strokeOpacity={isAdmin ? 0.12 : 0.22}
        strokeWidth="3.5"
      />
      <path
        d="M17.5 23.5C13.2 28.2 13.2 35.8 17.5 40.5"
        stroke={isAdmin ? '#FFFFFF' : '#4E1313'}
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <path
        d="M46.5 23.5C50.8 28.2 50.8 35.8 46.5 40.5"
        stroke={isAdmin ? '#FFFFFF' : '#4E1313'}
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <path
        d="M25.5 23.2C25.5 21.3 27.6 20.1 29.2 21.1L41.4 28.6C43 29.6 43 32 41.4 33L29.2 40.5C27.6 41.5 25.5 40.3 25.5 38.4V23.2Z"
        fill={isAdmin ? '#FFFFFF' : '#4E1313'}
      />
      <circle
        cx="49.5"
        cy="14.5"
        r="4.4"
        fill={isAdmin ? '#D9F7C6' : '#F05A28'}
        stroke={isAdmin ? '#111318' : '#FFF9F0'}
        strokeWidth="2.2"
      />
    </svg>
  );
}
