import { NextResponse } from 'next/server';
import { requireAuth, toErrorResponse } from '@/server/auth';
import { getUserProfile } from '@/server/contest-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    const profile = await getUserProfile(user.id);
    return NextResponse.json(profile);
  } catch (err) {
    return toErrorResponse(err);
  }
}
