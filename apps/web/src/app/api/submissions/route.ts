import { NextResponse } from 'next/server';
import { Platform } from 'shared';
import { requireAuth, ServerHttpError, toErrorResponse } from '@/server/auth';
import { submitOneShotLivestream } from '@/server/contest-service';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/server/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    await enforceRateLimit(request, RATE_LIMIT_RULES.SUBMISSION_WRITE);
    const user = await requireAuth(request);
    const formData = await request.formData();

    const platformRaw = formData.get('platform');
    const channelUrlRaw = formData.get('channelUrl');
    const inLiveFile = formData.get('inLiveImage');
    const summaryFile = formData.get('summaryImage');

    if (
      platformRaw !== Platform.TIKTOK &&
      platformRaw !== Platform.FACEBOOK
    ) {
      throw new ServerHttpError(400, 'Vui lòng chọn nền tảng TikTok hoặc Facebook.');
    }
    if (typeof channelUrlRaw !== 'string' || !channelUrlRaw.trim()) {
      throw new ServerHttpError(400, 'Vui lòng nhập link phiên LIVE.');
    }
    if (!(inLiveFile instanceof File) || !(summaryFile instanceof File)) {
      throw new ServerHttpError(
        400,
        'Vui lòng tải lên đủ 02 ảnh minh chứng (Ảnh đang LIVE và Ảnh báo cáo tổng kết).',
      );
    }

    const [inLiveBuf, summaryBuf] = await Promise.all([
      inLiveFile.arrayBuffer().then((ab) => Buffer.from(ab)),
      summaryFile.arrayBuffer().then((ab) => Buffer.from(ab)),
    ]);

    const result = await submitOneShotLivestream({
      userId: user.id,
      platform: platformRaw as Platform,
      channelUrl: channelUrlRaw.trim(),
      inLiveBuffer: inLiveBuf,
      summaryBuffer: summaryBuf,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
