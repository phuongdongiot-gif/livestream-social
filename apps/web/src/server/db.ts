import * as crypto from 'crypto';
import { Pool } from 'pg';

declare global {
  // eslint-disable-next-line no-var
  var __livestreamPgPool: Pool | undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function getDbPool(): Pool {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error(
      'DATABASE_URL chưa được cấu hình trên Vercel Environment Variables.',
    );
  }

  if (!globalThis.__livestreamPgPool) {
    const needsSsl =
      connectionString.includes('sslmode=require') ||
      connectionString.includes('neon.tech');

    globalThis.__livestreamPgPool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 15_000,
      connectionTimeoutMillis: 10_000,
      ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    });
  }

  return globalThis.__livestreamPgPool;
}

/**
 * Generates a collision-resistant CUID-compatible string ID matching Prisma defaults.
 */
export function generateId(): string {
  const ts = Date.now().toString(36);
  const rand = crypto.randomBytes(8).toString('hex');
  return `c${ts}${rand}`;
}
