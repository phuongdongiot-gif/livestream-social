import { NextResponse } from 'next/server';
import { UpdateAiLimitsInput } from 'shared';
import { requireAdmin, toErrorResponse } from '@/server/auth';
import { updateAiLimitsServerless } from '@/server/monitoring-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(request: Request) {
  try {
    await requireAdmin(request);
    const body = (await request.json()) as UpdateAiLimitsInput;
    const data = await updateAiLimitsServerless(body);
    return NextResponse.json(data);
  } catch (err) {
    return toErrorResponse(err);
  }
}
