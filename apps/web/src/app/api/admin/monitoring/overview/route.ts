import { NextResponse } from 'next/server';
import { requireAdmin, toErrorResponse } from '@/server/auth';
import { getMonitoringOverview } from '@/server/monitoring-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const { searchParams } = new URL(request.url);
    const days = Number.parseInt(searchParams.get('days') || '14', 10);
    const data = await getMonitoringOverview(Number.isNaN(days) ? 14 : days);
    return NextResponse.json(data);
  } catch (err) {
    return toErrorResponse(err);
  }
}
