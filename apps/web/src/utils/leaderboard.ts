import { LeaderboardEntryDto } from 'shared';

/**
 * Orders top-3 podium entries into classic Olympic layout: [2nd, 1st, 3rd].
 */
export function buildPodiumOrder<T>(topEntries: T[]): T[] {
  return topEntries.length === 3
    ? [topEntries[1], topEntries[0], topEntries[2]]
    : topEntries;
}

export function summarizeLeaderboardTotals(entries: LeaderboardEntryDto[]): {
  totalViews: number;
  totalSessions: number;
  totalInteractions: number;
} {
  return entries.reduce(
    (acc, entry) => ({
      totalViews: acc.totalViews + entry.totalViews,
      totalSessions: acc.totalSessions + entry.approvedSessions,
      totalInteractions: acc.totalInteractions + entry.totalInteractions,
    }),
    { totalViews: 0, totalSessions: 0, totalInteractions: 0 },
  );
}
