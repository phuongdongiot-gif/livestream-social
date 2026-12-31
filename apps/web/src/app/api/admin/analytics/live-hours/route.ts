import { NextResponse } from 'next/server';
import { LiveHoursPeriod, Platform } from 'shared';
import { requireAdmin, toErrorResponse } from '@/server/auth';
import { getLiveHoursAnalyticsReport } from '@/server/live-hours-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const { searchParams } = new URL(request.url);
    const rawPeriod = searchParams.get('period') as LiveHoursPeriod | null;
    const rawPlatform = searchParams.get('platform');
    const platform =
      rawPlatform === Platform.TIKTOK || rawPlatform === Platform.FACEBOOK
        ? (rawPlatform as Platform)
        : undefined;
    const includePending = searchParams.get('includePending') !== 'false';

    const data = await getLiveHoursAnalyticsReport({
      period: rawPeriod ?? 'week',
      date: searchParams.get('date') || undefined,
      platform,
      includePending,
      search: searchParams.get('search') || undefined,
    });
    return NextResponse.json(data);
  } catch (err) {
    return toErrorResponse(err);
  }
}
