import { NextResponse } from 'next/server';
import { Platform } from 'shared';
import { requireAuth, ServerHttpError, toErrorResponse } from '@/server/auth';
import { submitProofForSession } from '@/server/contest-service';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/server/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await enforceRateLimit(request, RATE_LIMIT_RULES.SUBMISSION_WRITE);
    const user = await requireAuth(request);
    const { id } = await context.params;
    const formData = await request.formData();

    const inLiveFile = formData.get('inLiveImage');
    const summaryFile = formData.get('summaryImage');

    if (!(inLiveFile instanceof File) || !(summaryFile instanceof File)) {
      throw new ServerHttpError(
        400,
        'Vui lòng tải lên đủ 02 ảnh minh chứng (Ảnh đang LIVE và Ảnh báo cáo tổng kết).',
      );
    }

    const platformRaw = formData.get('platform');
    const channelUrlRaw = formData.get('channelUrl');

    const platform =
      platformRaw === Platform.TIKTOK || platformRaw === Platform.FACEBOOK
        ? (platformRaw as Platform)
        : undefined;
    const channelUrl =
      typeof channelUrlRaw === 'string' && channelUrlRaw.trim()
        ? channelUrlRaw.trim()
        : undefined;

    const [inLiveBuf, summaryBuf] = await Promise.all([
      inLiveFile.arrayBuffer().then((ab) => Buffer.from(ab)),
      summaryFile.arrayBuffer().then((ab) => Buffer.from(ab)),
    ]);

    const result = await submitProofForSession({
      userId: user.id,
      submissionId: id,
      platform,
      channelUrl,
      inLiveBuffer: inLiveBuf,
      summaryBuffer: summaryBuf,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
