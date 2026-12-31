import { NextResponse } from 'next/server';
import { Platform } from 'shared';
import { requireAuth, ServerHttpError, toErrorResponse } from '@/server/auth';
import { registerLiveLink } from '@/server/contest-service';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/server/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    await enforceRateLimit(request, RATE_LIMIT_RULES.SUBMISSION_WRITE);
    const user = await requireAuth(request);
    const body = (await request.json()) as {
      platform?: Platform;
      channelUrl?: string;
      sessionSlot?: number | null;
    };
    if (!body?.platform || !body?.channelUrl) {
      throw new ServerHttpError(400, 'Vui lòng chọn nền tảng và nhập link phiên LIVE.');
    }
    const result = await registerLiveLink(user.id, {
      platform: body.platform,
      channelUrl: body.channelUrl,
      sessionSlot: body.sessionSlot ?? null,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
