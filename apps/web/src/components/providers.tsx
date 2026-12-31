'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import React, { useState } from 'react';
import { Toaster } from 'sonner';
import { BackendStatusBanner } from '@/components/backend-status-banner';
import { PersistentShell } from '@/components/persistent-shell';
import { SentryBrowserMonitor } from '@/components/sentry-monitor';
import { AuthProvider } from '@/lib/auth-context';
import { BackendStatusProvider } from '@/lib/backend-status-context';
import { ApiError, isBackendUnreachableError } from '@/utils/error';

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            retry: (failureCount, error) => {
              // Don't retry 4xx client errors or confirmed backend-offline states aggressively
              if (error instanceof ApiError && error.statusCode >= 400 && error.statusCode < 500) {
                return false;
              }
              if (isBackendUnreachableError(error)) {
                return failureCount < 1;
              }
              return failureCount < 1;
            },
            refetchOnWindowFocus: false,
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
            <Toaster position="bottom-right" richColors closeButton />
          </AuthProvider>
        </BackendStatusProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
}
