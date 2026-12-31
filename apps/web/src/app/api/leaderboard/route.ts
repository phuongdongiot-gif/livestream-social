import { NextResponse } from 'next/server';
import { LeaderboardPeriod, LeaderboardSortBy, Platform } from 'shared';
import { toErrorResponse } from '@/server/auth';
import { getLeaderboard } from '@/server/contest-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawPeriod = searchParams.get('period') || 'all';
    const period: LeaderboardPeriod =
      rawPeriod === 'day' || rawPeriod === 'week' || rawPeriod === 'all'
        ? rawPeriod
        : 'all';
    const rawSort = searchParams.get('sortBy') || 'score';
    const sortBy: LeaderboardSortBy =
      rawSort === 'duration' || rawSort === 'sessions' || rawSort === 'score'
        ? rawSort
        : 'score';
    const rawPlatform = searchParams.get('platform');
    const platform =
      rawPlatform === Platform.TIKTOK || rawPlatform === Platform.FACEBOOK
        ? (rawPlatform as Platform)
        : undefined;
    const search = searchParams.get('search') || undefined;

    const entries = await getLeaderboard({ period, platform, search, sortBy });
    return NextResponse.json(entries);
  } catch (err) {
    return toErrorResponse(err);
  }
}
