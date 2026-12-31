import { NextResponse } from 'next/server';
import { toErrorResponse } from '@/server/auth';
import { registerUser } from '@/server/contest-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      phone?: string;
      fullName?: string;
      employeeCode?: string | null;
      password?: string;
    };
    const result = await registerUser({
      phone: body?.phone || '',
      fullName: body?.fullName || '',
      employeeCode: body?.employeeCode ?? null,
      password: body?.password || '',
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
