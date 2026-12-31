import { NextResponse } from 'next/server';
import { ContestConfigInput } from 'shared';
import { requireAdmin, toErrorResponse } from '@/server/auth';
import { getOrCreateConfig, updateConfig } from '@/server/contest-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const config = await getOrCreateConfig();
    return NextResponse.json(config);
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function PATCH(request: Request) {
  try {
    await requireAdmin(request);
    const body = (await request.json()) as ContestConfigInput;
    const updated = await updateConfig(body);
    return NextResponse.json(updated);
  } catch (err) {
    return toErrorResponse(err);
  }
}
