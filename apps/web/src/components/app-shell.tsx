'use client';

import { LayoutGroup, motion } from 'framer-motion';
import {
  History,
  LogOut,
  ShieldCheck,
  Trophy,
  UploadCloud,
  UserCircle2,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { UserRole } from 'shared';
import { useIsShellMounted } from '@/components/persistent-shell';
import { BrandMark } from '@/components/ui/brand-mark';
import { Button, buttonVariants } from '@/components/ui/button';
import { RouteProgressBar } from '@/components/ui/route-progress-bar';
import { useAuth } from '@/lib/auth-context';
import { buildLoginRedirectUrl } from '@/utils/auth-redirect';
import { cn } from '@/utils/cn';

const PROTECTED_PATHS = new Set(['/submit', '/my-submissions']);

const DESKTOP_NAV = [
  { href: '/', label: 'Trang chủ' },
  { href: '/submit', label: 'Nộp bài' },
  { href: '/my-submissions', label: 'Lịch sử' },
  { href: '/leaderboard', label: 'Xếp hạng' },
];

const MOBILE_NAV = [
  { href: '/submit', label: 'Nộp bài', icon: UploadCloud },
  { href: '/my-submissions', label: 'Lịch sử', icon: History },
  { href: '/leaderboard', label: 'Xếp hạng', icon: Trophy },
  { href: '/account', label: 'Tài khoản', icon: UserCircle2 },
];

export function AppShell({
  children,
  isPersistentHost = false,
}: {
  children: React.ReactNode;
  isPersistentHost?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading: authLoading, logout } = useAuth();
  const alreadyMounted = useIsShellMounted();
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  useEffect(() => {
    if (!pendingHref) return;
    const timer = window.setTimeout(() => setPendingHref(null), 5000);
    return () => window.clearTimeout(timer);
  }, [pendingHref]);

  const activePathname = pendingHref ?? pathname;
  const isNavigating = Boolean(pendingHref && pendingHref !== pathname);

  const resolveNavHref = (href: string) => {
    if (!authLoading && !user && PROTECTED_PATHS.has(href)) {
      return buildLoginRedirectUrl(href);
    }
    return href;
  };

  const handleNavClick = (rawHref: string, targetHref: string) => {
    if (targetHref === pathname) return;
    // Only slide the optimistic pill to rawHref when actually staying on that route
    setPendingHref(targetHref === rawHref ? rawHref : '/login');
  };

  if (alreadyMounted && !isPersistentHost) {
    return (
      <motion.div
        key={pathname}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </motion.div>
    );
  }

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  return (
    <div className="theme-contestant min-h-screen flex flex-col pb-28 md:pb-10">
      <RouteProgressBar active={isNavigating} variant="contestant" />
      {/* Playful Wuffi-style Top Header */}
      <header className="sticky top-0 z-40 px-3 sm:px-6 pt-2.5 sm:pt-3 pb-2">
        <div className="mx-auto flex h-13 sm:h-14 max-w-6xl items-center justify-between gap-2.5 sm:gap-3 rounded-2xl md:rounded-full border-2 border-[#4E1313]/10 bg-white/92 px-2.5 sm:px-4 backdrop-blur-md shadow-[0_8px_24px_rgba(78,19,19,0.06)]">
          {/* Playful Brand Mark */}
          <Link
            href="/"
            aria-label="Trang chủ"
            className="flex items-center shrink-0 transition-transform active:scale-95"
          >
            <BrandMark variant="contestant" className="h-9 w-9 shadow-xs" />
          </Link>

          {/* Desktop Navigation Pills */}
          <LayoutGroup id="wuffi-desktop-nav-group">
            <nav
              aria-label="Điều hướng chính"
              className="hidden md:flex items-center gap-1"
            >
              {DESKTOP_NAV.map((item) => {
                const active = activePathname === item.href;
                const targetHref = resolveNavHref(item.href);
                return (
                  <Link
                    key={item.href}
                    href={targetHref}
                    prefetch={false}
                    onClick={() => handleNavClick(item.href, targetHref)}
                    className={cn(
                      'relative rounded-full px-4 py-2 text-xs font-extrabold transition-colors whitespace-nowrap active:scale-[0.97]',
                      active
                        ? 'text-[#FFF9F0]'
                        : 'text-[#4E1313]/75 hover:text-[#4E1313]',
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="wuffi-pill-nav"
                        transition={{
                          type: 'spring',
                          stiffness: 380,
                          damping: 30,
                          mass: 0.75,
                        }}
                        className="absolute inset-0 rounded-full bg-[#4E1313]"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </Link>
                );
              })}
              {user?.role === UserRole.ADMIN && (
                <Link
                  href="/admin"
                  prefetch={false}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#FF9EC9]/45 px-3.5 py-2 text-xs font-extrabold text-[#4E1313] hover:bg-[#FF9EC9]/70 transition-colors active:scale-95"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Quản trị
                </Link>
              )}
            </nav>
          </LayoutGroup>

          {/* Right Auth / User */}
          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <>
                {user.role === UserRole.ADMIN && (
                  <Link
                    href="/admin"
                    className="md:hidden inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#FF9EC9] px-3 text-xs font-extrabold text-[#4E1313] active:scale-95 transition-transform"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Admin
                  </Link>
                )}
                <Link
                  href="/account"
                  aria-label={`Tài khoản ${user.fullName}`}
                  className="sm:hidden inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#4E1313] text-xs font-black text-[#FFA928] shadow-xs active:scale-95 transition-transform"
                >
                  {user.fullName.charAt(0).toUpperCase()}
                </Link>
                <Link
                  href="/account"
                  className="hidden sm:inline-flex items-center gap-2 rounded-full border-2 border-[#4E1313]/10 bg-[#FFF9F0] pl-1 pr-3 py-1 text-xs font-extrabold text-[#4E1313] hover:bg-[#FFA928]/25 transition-colors"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#4E1313] text-[11px] font-black text-[#FFA928]">
                    {user.fullName.charAt(0).toUpperCase()}
                  </span>
                  <span className="max-w-[140px] truncate">{user.fullName}</span>
                </Link>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleLogout}
                  aria-label="Đăng xuất"
                  title="Đăng xuất"
                  className="hidden md:inline-flex h-9 w-9 text-[#4E1313] hover:bg-[#4E1313]/10"
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </>
            ) : (
              <div className="flex items-center gap-1.5">
                <Link
                  href="/login"
                  className={cn(
                    buttonVariants({ variant: 'ghost', size: 'sm' }),
                    'min-h-[40px] px-3 text-[#4E1313] font-extrabold hover:bg-[#FFA928]/20',
                  )}
                >
                  Đăng nhập
                </Link>
                <Link
                  href="/register"
                  className="inline-flex min-h-[38px] sm:min-h-[40px] items-center justify-center rounded-xl md:rounded-full bg-[#4E1313] px-4 text-xs font-extrabold text-[#FFF9F0] shadow-xs hover:bg-[#6A1B1B] active:scale-95 transition-all"
                >
                  Đăng ký
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={cn(
          'mx-auto w-full max-w-6xl flex-1 px-4 py-4 sm:px-6 sm:py-6 transition-opacity duration-150',
          isNavigating && 'opacity-55',
        )}
      >
        {children}
      </main>

      {/* Mobile Tactile Floating Dock (Deep Espresso + Spring Marigold Active Pill + Safe Area) */}
      <LayoutGroup id="wuffi-mobile-dock-group">
        <nav
          className="fixed inset-x-3 z-40 rounded-2xl bg-[#4E1313] p-1.5 shadow-[0_12px_28px_rgba(78,19,19,0.3)] md:hidden"
          style={{ bottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))' }}
          aria-label="Điều hướng di động"
        >
          <div className="grid grid-cols-4 gap-1">
            {MOBILE_NAV.map((item) => {
              const Icon = item.icon;
              const active = activePathname === item.href;
              const targetHref = resolveNavHref(item.href);
              return (
                <Link
                  key={item.href}
                  href={targetHref}
                  prefetch={false}
                  onClick={() => handleNavClick(item.href, targetHref)}
                  className={cn(
                    'relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-extrabold transition-colors active:scale-95',
                    active
                      ? 'text-[#4E1313]'
                      : 'text-[#FFF9F0]/80 hover:text-[#FFF9F0]',
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="wuffi-mobile-dock"
                      transition={{
                        type: 'spring',
                        stiffness: 380,
                        damping: 30,
                        mass: 0.75,
                      }}
                      className="absolute inset-0 rounded-xl bg-[#FFA928] shadow-xs"
                    />
                  )}
                  <Icon className="relative z-10 h-4 w-4 stroke-[2.4]" />
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </LayoutGroup>
    </div>
  );
}
