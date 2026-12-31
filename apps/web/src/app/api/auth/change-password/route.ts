import { NextResponse } from 'next/server';
import { requireAuth, toErrorResponse } from '@/server/auth';
import { changeUserPassword } from '@/server/contest-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const user = requireAuth(request);
    const body = (await request.json()) as {
      currentPassword?: string;
      newPassword?: string;
    };
    const result = await changeUserPassword(
      user.id,
      body?.currentPassword || '',
      body?.newPassword || '',
    );
    return NextResponse.json(result);
  } catch (err) {
    return toErrorResponse(err);
  }
}
