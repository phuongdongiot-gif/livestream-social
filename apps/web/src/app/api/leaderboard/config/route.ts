import { NextResponse } from 'next/server';
import { getPublicContestConfig } from '@/server/contest-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const config = await getPublicContestConfig();
    return NextResponse.json(config);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Không thể tải cấu hình cuộc thi';
    return NextResponse.json({ statusCode: 500, message }, { status: 500 });
  }
}
