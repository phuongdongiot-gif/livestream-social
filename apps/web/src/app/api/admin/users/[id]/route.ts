import { NextResponse } from 'next/server';
import { adminUpdateUserSchema } from 'shared';
import { requireAdmin, toErrorResponse } from '@/server/auth';
import { deleteAdminUser, updateAdminUser } from '@/server/contest-service';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/server/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await enforceRateLimit(request, RATE_LIMIT_RULES.ADMIN_USER_MANAGE);
    const admin = await requireAdmin(request);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = adminUpdateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          message:
            parsed.error.errors[0]?.message || 'Thông tin cập nhật chưa hợp lệ',
        },
        { status: 400 },
      );
    }
    const updated = await updateAdminUser(id, parsed.data, admin.id);
    return NextResponse.json(updated);
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await enforceRateLimit(request, RATE_LIMIT_RULES.ADMIN_USER_MANAGE);
    const admin = await requireAdmin(request);
    const { id } = await context.params;
    const result = await deleteAdminUser(id, admin.id);
    return NextResponse.json(result);
  } catch (err) {
    return toErrorResponse(err);
  }
}
