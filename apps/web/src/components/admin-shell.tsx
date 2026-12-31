'use client';

import { LayoutGroup, motion } from 'framer-motion';
import {
  Activity,
  ArrowLeft,
  Bell,
  CheckSquare,
  LayoutDashboard,
  ListFilter,
  Loader2,
  LogOut,
  Settings,
  ShieldAlert,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { UserRole } from 'shared';
import { toast } from 'sonner';
import { useIsShellMounted } from '@/components/persistent-shell';
import { BrandMark } from '@/components/ui/brand-mark';
import { Button } from '@/components/ui/button';
import { RouteProgressBar } from '@/components/ui/route-progress-bar';
import { useAdminOverviewQuery } from '@/hooks/queries/use-admin';
import { useAuth } from '@/lib/auth-context';
import { buildLoginRedirectUrl } from '@/utils/auth-redirect';
import { cn } from '@/utils/cn';

const ADMIN_NAV = [
  { href: '/admin', label: 'Tổng quan', mobileLabel: 'Tổng quan', icon: LayoutDashboard },
  { href: '/admin/review', label: 'Duyệt bài', mobileLabel: 'Duyệt', icon: CheckSquare, hasBadge: true },
  { href: '/admin/submissions', label: 'Bài nộp', mobileLabel: 'Bài nộp', icon: ListFilter },
  { href: '/admin/users', label: 'Tài khoản', mobileLabel: 'Tài khoản', icon: Users },
  { href: '/admin/logs', label: 'API & Log', mobileLabel: 'Log', icon: Activity },
  { href: '/admin/settings', label: 'Thể lệ', mobileLabel: 'Cài đặt', icon: Settings },
];

export function AdminShell({
  children,
  isPersistentHost = false,
}: {
  children: React.ReactNode;
  isPersistentHost?: boolean;
}) {
  const { user, isLoading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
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

  const isAdmin = user?.role === UserRole.ADMIN;

  useEffect(() => {
    if (alreadyMounted && !isPersistentHost) return;
    if (isLoading) return;
    if (!user) {
      router.replace(buildLoginRedirectUrl(pathname || '/admin'));
      return;
    }
    if (user.role !== UserRole.ADMIN) {
      toast.error('Bạn không có quyền truy cập khu vực Quản trị.');
      router.replace('/submit');
    }
  }, [alreadyMounted, isPersistentHost, isLoading, user, router, pathname]);

  const { data: overview } = useAdminOverviewQuery(
    isAdmin && (!alreadyMounted || isPersistentHost),
  );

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

  if (isLoading) {
    return (
      <div className="theme-admin flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#111318]" />
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="theme-admin flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
        <ShieldAlert className="h-12 w-12 text-rose-500" />
        <h1 className="text-xl font-bold text-slate-900">
          Không có quyền truy cập
        </h1>
        <p className="text-sm text-slate-500">
          Đang chuyển hướng bạn trở lại trang phù hợp...
        </p>
      </div>
    );
  }

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  const pendingCount = overview?.needsReviewCount ?? 0;

  const currentNavItem =
    ADMIN_NAV.find((item) => item.href === activePathname) ?? ADMIN_NAV[0];

  return (
    <div className="theme-admin min-h-screen flex flex-col pb-24 lg:pb-12">
      <RouteProgressBar active={isNavigating} variant="admin" />
      {/* Top Bar: Slim 1-row on Mobile (Bottom Tab Bar handles navigation), Full Pill Nav on Desktop */}
      <header className="sticky top-0 z-40 px-4 py-2.5 sm:px-6 lg:px-8 lg:pt-3 lg:pb-2 bg-[#f6f8fc]/92 backdrop-blur-md border-b border-slate-200/60 lg:bg-transparent lg:backdrop-blur-none lg:border-b-0">
        <div className="mx-auto max-w-[1380px]">
          <div className="flex h-12 lg:h-14 items-center justify-between gap-2.5">
            {/* Minimal Black Square Brand Mark + Current Section on Mobile */}
            <Link
              href="/admin"
              aria-label="Trang quản trị"
              className="flex items-center gap-2.5 min-w-0 shrink-0 transition-transform active:scale-95"
            >
              <BrandMark variant="admin" className="h-9 w-9 lg:h-10 lg:w-10 shadow-sm shrink-0" />
              <div className="lg:hidden min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 leading-none">
                  Admin Studio
                </p>
                <p className="text-sm font-extrabold text-[#111318] truncate leading-tight mt-0.5">
                  {currentNavItem.label}
                </p>
              </div>
            </Link>

            {/* Centered Pill Nav with Black Active Tab (Desktop) */}
            <LayoutGroup id="admin-top-nav-group">
              <nav
                aria-label="Điều hướng quản trị"
                className="hidden lg:inline-flex items-center gap-1 rounded-full bg-white/90 p-1.5 shadow-[0_6px_22px_rgba(17,19,24,0.05)] border border-slate-200/70 backdrop-blur-md"
              >
                {ADMIN_NAV.map((item) => {
                  const active = activePathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch={false}
                      onClick={() => setPendingHref(item.href)}
                      className={cn(
                        'relative inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-bold transition-colors whitespace-nowrap active:scale-[0.97]',
                        active
                          ? 'text-white'
                          : 'text-slate-500 hover:text-[#111318]',
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="admin-top-pill"
                          transition={{
                            type: 'spring',
                            stiffness: 380,
                            damping: 30,
                            mass: 0.75,
                          }}
                          className="absolute inset-0 rounded-full bg-[#111318]"
                        />
                      )}
                      <span className="relative z-10 inline-flex items-center gap-1.5">
                        {item.label}
                        {item.hasBadge && pendingCount > 0 && (
                          <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white tabular-nums">
                            {pendingCount}
                          </span>
                        )}
                      </span>
                    </Link>
                  );
                })}
              </nav>
            </LayoutGroup>

            {/* Right Utility Icons + Avatar */}
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/submit"
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-bold text-slate-700 shadow-xs border border-slate-200/80 hover:bg-slate-50 transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Trang thí sinh</span>
                <span className="sm:hidden">Thí sinh</span>
              </Link>

              <Link
                href="/admin/review"
                aria-label="Hàng đợi chờ duyệt"
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-700 shadow-xs border border-slate-200/80 hover:bg-slate-50 transition-colors"
              >
                <Bell className="h-4 w-4" />
                {pendingCount > 0 && (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
                )}
              </Link>

              <div className="hidden sm:flex h-10 items-center gap-2 rounded-full bg-white pl-1.5 pr-3.5 shadow-xs border border-slate-200/80">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#9DA2FF] to-[#7DD3FC] text-[11px] font-extrabold text-[#111318]">
                  {user.fullName.charAt(0).toUpperCase()}
                </span>
                <span className="max-w-[190px] truncate text-xs font-bold text-[#111318]">
                  {user.fullName}
                </span>
              </div>

              <Button
                variant="outline"
                size="icon"
                onClick={handleLogout}
                aria-label="Đăng xuất"
                title="Đăng xuất"
                className="h-10 w-10 bg-white border-slate-200/80 text-slate-600 hover:text-rose-600"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Body with Left Floating Vertical Icon Rail (Desktop, Image 2 signature!) */}
      <div className="mx-auto flex w-full max-w-[1380px] flex-1 gap-6 px-4 py-3 sm:px-6 lg:px-8">
        <aside
          aria-label="Thanh công cụ nhanh"
          className="hidden lg:flex flex-col items-center pt-14 shrink-0"
        >
          <LayoutGroup id="admin-rail-group">
            <div className="sticky top-28 flex flex-col items-center gap-2 rounded-full bg-white p-2 shadow-[0_10px_30px_rgba(17,19,24,0.06)] border border-slate-200/70">
              {ADMIN_NAV.map((item) => {
                const Icon = item.icon;
                const active = activePathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={false}
                    onClick={() => setPendingHref(item.href)}
                    title={item.label}
                    aria-label={item.label}
                    className={cn(
                      'relative flex h-11 w-11 items-center justify-center rounded-full transition-colors duration-200',
                      active
                        ? 'text-white'
                        : 'text-slate-500 hover:bg-slate-100/80 hover:text-[#111318]',
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="admin-rail-pill"
                        transition={{
                          type: 'spring',
                          stiffness: 380,
                          damping: 30,
                          mass: 0.75,
                        }}
                        className="absolute inset-0 rounded-full bg-[#111318] shadow-sm"
                      />
                    )}
                    <motion.span
                      whileHover={{ scale: 1.08 }}
                      whileTap={{ scale: 0.88 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 24 }}
                      className="relative z-10 flex items-center justify-center"
                    >
                      <Icon className="h-[18px] w-[18px]" />
                    </motion.span>
                    {item.hasBadge && pendingCount > 0 && !active && (
                      <span className="absolute right-2 top-2 z-20 h-2 w-2 rounded-full bg-rose-500" />
                    )}
                  </Link>
                );
              })}
            </div>
          </LayoutGroup>
        </aside>

        <main
          className={cn(
            'flex-1 min-w-0 transition-opacity duration-150',
            isNavigating && 'opacity-55',
          )}
        >
          {children}
        </main>
      </div>

      {/* Mobile Floating Bottom Tab Bar (Thumb-Friendly 52px Touch Targets + Live Badge) */}
      <LayoutGroup id="admin-mobile-bottom-nav-group">
        <nav
          aria-label="Điều hướng quản trị di động"
          className="fixed inset-x-3 bottom-3 z-40 lg:hidden"
          style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        >
          <div className="mx-auto grid max-w-md grid-cols-6 gap-0.5 rounded-[26px] border border-slate-200/80 bg-white/95 p-1.5 shadow-[0_14px_38px_rgba(17,19,24,0.16)] backdrop-blur-xl">
            {ADMIN_NAV.map((item) => {
              const Icon = item.icon;
              const active = activePathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={false}
                  onClick={() => setPendingHref(item.href)}
                  className={cn(
                    'relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-[20px] px-0.5 text-[9.5px] font-bold transition-colors active:scale-95',
                    active
                      ? 'text-white'
                      : 'text-slate-500 hover:text-[#111318]',
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="admin-mobile-bottom-pill"
                      transition={{
                        type: 'spring',
                        stiffness: 420,
                        damping: 32,
                        mass: 0.72,
                      }}
                      className="absolute inset-0 rounded-[20px] bg-[#111318] shadow-sm"
                    />
                  )}
                  <span className="relative z-10 flex items-center justify-center">
                    <Icon className="h-[18px] w-[18px]" />
                    {item.hasBadge && pendingCount > 0 && (
                      <span
                        className={cn(
                          'absolute -right-2.5 -top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-black tabular-nums ring-2',
                          active
                            ? 'bg-rose-500 text-white ring-[#111318]'
                            : 'bg-rose-500 text-white ring-white',
                        )}
                      >
                        {pendingCount > 99 ? '99+' : pendingCount}
                      </span>
                    )}
                  </span>
                  <span className="relative z-10 leading-none truncate max-w-full">
                    {item.mobileLabel}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>
      </LayoutGroup>
    </div>
  );
}
