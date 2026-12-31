import { z } from 'zod';

export const leaderboardPeriodSchema = z.enum(['day', 'week', 'all']);
export const leaderboardSortBySchema = z.enum(['score', 'duration', 'sessions']);

export type LeaderboardPeriod = z.infer<typeof leaderboardPeriodSchema>;
export type LeaderboardSortBy = z.infer<typeof leaderboardSortBySchema>;

export interface LeaderboardEntryDto {
  rank: number;
  userId: string;
  fullName: string;
  employeeCode: string | null;
  approvedSessions: number;
  totalViews: number;
  totalInteractions: number;
  totalDurationMinutes: number;
  score: number;
  estimatedRewardVnd?: number;
}
