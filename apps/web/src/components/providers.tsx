'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import React, { useEffect, useState } from 'react';
import { Toaster } from 'sonner';
import { BackendStatusBanner } from '@/components/backend-status-banner';
import { PersistentShell } from '@/components/persistent-shell';
import { SentryBrowserMonitor } from '@/components/sentry-monitor';
import { AuthProvider } from '@/lib/auth-context';
import { BackendStatusProvider } from '@/lib/backend-status-context';
import { ApiError, isBackendUnreachableError } from '@/utils/error';

export function Providers({ children }: { children: React.ReactNode }) {
  const [isMobileViewport, setIsMobileViewport] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60_000,
            gcTime: 5 * 60_000,
            retry: (failureCount, error) => {
              // Don't retry 4xx client errors or confirmed backend-offline states
              if (
                error instanceof ApiError &&
                error.statusCode >= 400 &&
                error.statusCode < 500
              ) {
                return false;
              }
              if (isBackendUnreachableError(error)) {
                return false;
              }
              return failureCount < 1;
            },
            refetchOnWindowFocus: false,
            refetchOnReconnect: false,
          },
        },
      }),
  );

  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <BackendStatusProvider>
          <AuthProvider>
            <SentryBrowserMonitor />
            <BackendStatusBanner />
            <PersistentShell>{children}</PersistentShell>
            <Toaster
              position={isMobileViewport ? 'top-center' : 'bottom-right'}
              offset={isMobileViewport ? 68 : 20}
              duration={3200}
              richColors
              closeButton
            />
          </AuthProvider>
        </BackendStatusProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
}
