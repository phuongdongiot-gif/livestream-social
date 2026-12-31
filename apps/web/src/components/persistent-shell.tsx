'use client';

import { usePathname } from 'next/navigation';
import React, { createContext, useContext } from 'react';
import { AdminShell } from './admin-shell';
import { AppShell } from './app-shell';

export const ShellMountedContext = createContext(false);

export function useIsShellMounted() {
  return useContext(ShellMountedContext);
}

/**
 * Keeps AppShell / AdminShell persistently mounted across Next.js route changes
 * so Framer Motion shared-layout `layoutId` pills glide smoothly without unmounting.
 */
export function PersistentShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const isAdmin = pathname.startsWith('/admin');

  return (
    <ShellMountedContext.Provider value={true}>
      {isAdmin ? (
        <AdminShell isPersistentHost>{children}</AdminShell>
      ) : (
        <AppShell isPersistentHost>{children}</AppShell>
      )}
    </ShellMountedContext.Provider>
  );
}
