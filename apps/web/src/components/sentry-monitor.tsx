'use client';

import { useEffect } from 'react';
import { useAuth } from '@/lib/auth-context';
import { initBrowserSentry, syncSentryUser } from '@/lib/sentry';

/**
 * Bootstraps Sentry browser monitoring once and keeps masked user context synced.
 */
export function SentryBrowserMonitor() {
  const { user } = useAuth();

  useEffect(() => {
    initBrowserSentry();
  }, []);

  useEffect(() => {
    syncSentryUser(user);
  }, [user]);

  return null;
}
