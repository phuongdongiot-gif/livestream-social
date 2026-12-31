import { NextResponse } from 'next/server';
import { getDbPool, isDatabaseConfigured } from '@/server/db';
import { isImageKitConfigured } from '@/server/imagekit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        status: 'unconfigured',
        mode: 'vercel-cloud-direct',
        message:
          'DATABASE_URL chưa được cấu hình trên Vercel Environment Variables.',
      },
      { status: 503 },
    );
  }

  try {
    const pool = getDbPool();
    await pool.query('SELECT 1');
    return NextResponse.json({
      status: 'ok',
      mode: 'vercel-cloud-direct',
      database: 'connected',
      imagekit: isImageKitConfigured() ? 'configured' : 'missing_key',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: 'error',
        mode: 'vercel-cloud-direct',
        message:
          err instanceof Error
            ? err.message
            : 'Không thể kết nối Neon PostgreSQL.',
      },
      { status: 503 },
    );
  }
}
