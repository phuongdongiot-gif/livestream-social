'use client';

import * as Sentry from '@sentry/browser';
import type { UserProfile } from 'shared';

let sentryInitialized = false;

function maskPhone(phone: string): string {
  const digits = phone.replace(/\s+/g, '');
  if (digits.length < 6) return '***';
  return `${digits.slice(0, 3)}****${digits.slice(-3)}`;
}

export function isSentryEnabled(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN?.trim());
}

export function initBrowserSentry(): void {
  if (typeof window === 'undefined' || sentryInitialized) return;
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim();
  if (!dsn) return;

  Sentry.init({
    dsn,
    environment:
      process.env.NEXT_PUBLIC_VERCEL_ENV ||
      process.env.NODE_ENV ||
      'development',
    tracesSampleRate: 0.1,
    ignoreErrors: [
      'ResizeObserver loop limit exceeded',
      'ResizeObserver loop completed with undelivered notifications',
      'AbortError',
      'ChunkLoadError',
    ],
    beforeSend(event) {
      // Strip sensitive headers/cookies if present
      if (event.request?.headers) {
        delete event.request.headers.Authorization;
        delete event.request.headers.authorization;
        delete event.request.headers.Cookie;
      }
      return event;
    },
  });

  sentryInitialized = true;
}

export function syncSentryUser(user: UserProfile | null): void {
  if (typeof window === 'undefined' || !sentryInitialized) return;
  if (!user) {
    Sentry.setUser(null);
    return;
  }
  Sentry.setUser({
    id: user.id,
    username: `${user.fullName} (${maskPhone(user.phone)})`,
    segment: user.role,
  });
}

export function captureBrowserException(
  error: unknown,
  context?: Record<string, unknown>,
): void {
  if (typeof window === 'undefined') return;
  if (!sentryInitialized) {
    initBrowserSentry();
  }
  if (!sentryInitialized) return;

  Sentry.withScope((scope) => {
    if (context) {
      scope.setContext('app_context', context);
    }
    Sentry.captureException(
      error instanceof Error ? error : new Error(String(error)),
    );
  });
}
