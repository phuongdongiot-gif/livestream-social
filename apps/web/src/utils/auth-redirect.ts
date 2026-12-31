import { UserRole } from 'shared';

/**
 * Checks whether a redirect target is a safe relative internal route
 * (prevents protocol-relative //evil.com open redirects).
 */
export function isSafeInternalPath(path: string | null | undefined): path is string {
  return Boolean(path && path.startsWith('/') && !path.startsWith('//'));
}

export function buildLoginRedirectUrl(currentPath: string): string {
  const safePath = isSafeInternalPath(currentPath) ? currentPath : '/submit';
  return `/login?next=${encodeURIComponent(safePath)}`;
}

export function resolvePostLoginRedirect(
  nextPath: string | null | undefined,
  role: UserRole,
): string {
  if (isSafeInternalPath(nextPath)) {
    if (nextPath.startsWith('/admin') && role !== UserRole.ADMIN) {
      return '/submit';
    }
    return nextPath;
  }
  return role === UserRole.ADMIN ? '/admin' : '/submit';
}
