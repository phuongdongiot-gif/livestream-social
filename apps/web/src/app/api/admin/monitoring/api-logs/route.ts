import { NextResponse } from 'next/server';
import { requireAdmin, toErrorResponse } from '@/server/auth';
import { getMonitoringApiLogs } from '@/server/monitoring-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const { searchParams } = new URL(request.url);
    const page = Number.parseInt(searchParams.get('page') || '1', 10);
    const pageSize = Number.parseInt(searchParams.get('pageSize') || '20', 10);
    const data = await getMonitoringApiLogs({
      page: Number.isNaN(page) ? 1 : page,
      pageSize: Number.isNaN(pageSize) ? 20 : pageSize,
      method: searchParams.get('method') || undefined,
      statusGroup: searchParams.get('statusGroup') || undefined,
      search: searchParams.get('search') || undefined,
    });
    return NextResponse.json(data);
  } catch (err) {
    return toErrorResponse(err);
  }
}
