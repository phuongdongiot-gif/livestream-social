import { NextResponse } from 'next/server';
import { requireAdmin, toErrorResponse } from '@/server/auth';
import { testCloudConnectionsFromVercel } from '@/server/monitoring-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    await requireAdmin(request);
    const data = await testCloudConnectionsFromVercel();
    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
