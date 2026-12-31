import { NextResponse } from 'next/server';
import { adminCreateUserSchema, UserRole } from 'shared';
import { requireAdmin, toErrorResponse } from '@/server/auth';
import { createAdminUser, listAdminUsers } from '@/server/contest-service';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/server/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || undefined;
    const rawRole = searchParams.get('role');
    const role =
      rawRole === UserRole.ADMIN || rawRole === UserRole.CONTESTANT
        ? (rawRole as UserRole)
        : undefined;
    const users = await listAdminUsers(search, role);
    return NextResponse.json(users);
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    await enforceRateLimit(request, RATE_LIMIT_RULES.ADMIN_USER_MANAGE);
    await requireAdmin(request);
    const body = await request.json();
    const parsed = adminCreateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          message:
            parsed.error.errors[0]?.message || 'Thông tin tài khoản chưa hợp lệ',
        },
        { status: 400 },
      );
    }
    const created = await createAdminUser(parsed.data);
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
