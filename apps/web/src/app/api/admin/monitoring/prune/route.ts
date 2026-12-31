import { NextResponse } from 'next/server';
import { requireAdmin, toErrorResponse } from '@/server/auth';
import { pruneMonitoringLogs } from '@/server/monitoring-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    await requireAdmin(request);
    const body = (await request.json()) as { olderThanDays?: number };
    const data = await pruneMonitoringLogs(Number(body?.olderThanDays ?? 30));
    return NextResponse.json(data);
  } catch (err) {
    return toErrorResponse(err);
  }
}
