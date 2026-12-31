import { NextResponse } from 'next/server';
import { requireAdmin, toErrorResponse } from '@/server/auth';
import { listAdminUsers } from '@/server/contest-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || undefined;
    const users = await listAdminUsers(search);
    return NextResponse.json(users);
  } catch (err) {
    return toErrorResponse(err);
  }
}
