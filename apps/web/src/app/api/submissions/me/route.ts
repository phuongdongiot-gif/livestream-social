import { NextResponse } from 'next/server';
import { SubmissionStatus } from 'shared';
import { requireAuth, toErrorResponse } from '@/server/auth';
import { getMySubmissions } from '@/server/contest-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    const { searchParams } = new URL(request.url);
    const rawStatus = searchParams.get('status') as SubmissionStatus | null;
    const result = await getMySubmissions(user.id, rawStatus);
    return NextResponse.json(result);
  } catch (err) {
    return toErrorResponse(err);
  }
}
