import { NextResponse } from 'next/server';
import { toErrorResponse } from '@/server/auth';
import { loginUser } from '@/server/contest-service';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/server/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    await enforceRateLimit(request, RATE_LIMIT_RULES.AUTH_LOGIN);
    const body = (await request.json()) as { phone?: string; password?: string };
    const result = await loginUser({
      phone: body?.phone || '',
      password: body?.password || '',
    });
    return NextResponse.json(result);
  } catch (err) {
    return toErrorResponse(err);
  }
}
