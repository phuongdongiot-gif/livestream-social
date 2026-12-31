import { NextResponse } from 'next/server';
import { requireAdmin, toErrorResponse } from '@/server/auth';
import { resetUserPasswordByAdmin } from '@/server/contest-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    requireAdmin(request);
    const { id } = await context.params;
    const body = (await request.json()) as { newPassword?: string };
    const result = await resetUserPasswordByAdmin(id, body?.newPassword || '');
    return NextResponse.json(result);
  } catch (err) {
    return toErrorResponse(err);
  }
}
