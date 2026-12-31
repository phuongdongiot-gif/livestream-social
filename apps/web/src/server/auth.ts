import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import { NextResponse } from 'next/server';
import { UserRole } from 'shared';
import type { JwtUserPayload, RequestUser } from '@/types';
import { getDbPool } from './db';

export type { JwtUserPayload, RequestUser };

export class ServerHttpError extends Error {
  statusCode: number;
  retryAfterSec?: number;

  constructor(statusCode: number, message: string, retryAfterSec?: number) {
    super(message);
    this.name = 'ServerHttpError';
    this.statusCode = statusCode;
    this.retryAfterSec = retryAfterSec;
  }
}

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) {
    throw new ServerHttpError(
      500,
      'JWT_SECRET chưa được cấu hình trên Vercel Environment Variables.',
    );
  }
  return secret;
}

export function signAccessToken(payload: JwtUserPayload): string {
  const expiresIn = (process.env.JWT_EXPIRES_IN?.trim() ||
    '7d') as jwt.SignOptions['expiresIn'];
  return jwt.sign(payload, getJwtSecret(), { expiresIn });
}

export function verifyAccessToken(
  token: string,
): RequestUser & { tokenVersion: number } {
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as JwtUserPayload;
    if (!decoded?.sub || !decoded?.role) {
      throw new ServerHttpError(401, 'Phiên đăng nhập không hợp lệ.');
    }
    return {
      id: decoded.sub,
      phone: decoded.phone,
      role: decoded.role,
      tokenVersion: typeof decoded.tv === 'number' ? decoded.tv : 0,
    };
  } catch (err) {
    if (err instanceof ServerHttpError) throw err;
    throw new ServerHttpError(
      401,
      'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
    );
  }
}

export function extractBearerToken(request: Request): string | null {
  const authHeader =
    request.headers.get('authorization') ||
    request.headers.get('Authorization');
  if (!authHeader) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  return match?.[1]?.trim() || null;
}

/**
 * Verifies JWT signature AND checks `tokenVersion` against Neon DB so password
 * change / admin password reset immediately revokes all old sessions on Vercel too.
 */
export async function requireAuth(request: Request): Promise<RequestUser> {
  const token = extractBearerToken(request);
  if (!token) {
    throw new ServerHttpError(401, 'Vui lòng đăng nhập để tiếp tục.');
  }
  const verified = verifyAccessToken(token);
  const pool = getDbPool();
  const res = await pool.query(
    `SELECT id, phone, role, "tokenVersion" FROM "User" WHERE id = $1 LIMIT 1`,
    [verified.id],
  );
  if (res.rows.length === 0) {
    throw new ServerHttpError(
      401,
      'Tài khoản không tồn tại hoặc đã bị vô hiệu hóa.',
    );
  }
  const dbUser = res.rows[0];
  if (Number(dbUser.tokenVersion ?? 0) !== verified.tokenVersion) {
    throw new ServerHttpError(
      401,
      'Phiên đăng nhập đã bị thu hồi do mật khẩu vừa được thay đổi. Vui lòng đăng nhập lại.',
    );
  }

  return {
    id: dbUser.id,
    phone: dbUser.phone,
    role: dbUser.role as UserRole,
  };
}

export async function requireAdmin(request: Request): Promise<RequestUser> {
  const user = await requireAuth(request);
  if (user.role !== UserRole.ADMIN) {
    throw new ServerHttpError(
      403,
      'Bạn không có quyền truy cập chức năng quản trị.',
    );
  }
  return user;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function toErrorResponse(err: unknown): NextResponse {
  if (err instanceof ServerHttpError) {
    const headers: Record<string, string> = {};
    if (err.retryAfterSec) {
      headers['Retry-After'] = String(err.retryAfterSec);
    }
    return NextResponse.json(
      { statusCode: err.statusCode, message: err.message },
      { status: err.statusCode, headers },
    );
  }
  const message =
    err instanceof Error ? err.message : 'Đã xảy ra lỗi máy chủ.';
  return NextResponse.json(
    { statusCode: 500, message },
    { status: 500 },
  );
}
