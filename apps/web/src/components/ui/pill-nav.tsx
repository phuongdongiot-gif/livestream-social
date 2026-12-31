'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import React from 'react';
import { cn } from '@/utils/cn';

export interface PillNavItem {
  href: string;
  label: string;
  badge?: number;
  icon?: React.ReactNode;
}

export interface PillNavProps {
  items: PillNavItem[];
  activeHref: string;
  layoutId?: string;
  className?: string;
}

export function PillNav({
  items,
  activeHref,
  layoutId = 'pill-nav-indicator',
  className,
}: PillNavProps) {
  return (
    <nav
      aria-label="Điều hướng chính"
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full border border-white/75 bg-white/55 p-1.5 backdrop-blur-xl shadow-[0_6px_24px_rgba(20,25,24,0.05)]',
        className,
      )}
    >
      {items.map((item) => {
        const isActive =
          item.href === activeHref ||
          (item.href !== '/' &&
            item.href !== '/admin' &&
            activeHref.startsWith(`${item.href}/`));

        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'relative inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap',
              isActive
                ? 'text-slate-950'
                : 'text-slate-600 hover:text-slate-950',
            )}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-full bg-white shadow-[0_2px_10px_rgba(20,25,24,0.08)]"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {item.icon}
              <span>{item.label}</span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F05A28] px-1.5 text-[10px] font-extrabold text-white tabular-nums">
                  {item.badge}
                </span>
              )}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
