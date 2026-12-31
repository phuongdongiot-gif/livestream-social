import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import { NextResponse } from 'next/server';
import { UserRole } from 'shared';
import type { JwtUserPayload, RequestUser } from '@/types';

export type { JwtUserPayload, RequestUser };

export class ServerHttpError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = 'ServerHttpError';
    this.statusCode = statusCode;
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
  const expiresIn = (process.env.JWT_EXPIRES_IN?.trim() || '7d') as jwt.SignOptions['expiresIn'];
  return jwt.sign(payload, getJwtSecret(), { expiresIn });
}

export function verifyAccessToken(token: string): RequestUser {
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as JwtUserPayload;
    if (!decoded?.sub || !decoded?.role) {
      throw new ServerHttpError(401, 'Phiên đăng nhập không hợp lệ.');
    }
    return {
      id: decoded.sub,
      phone: decoded.phone,
      role: decoded.role,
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

export function requireAuth(request: Request): RequestUser {
  const token = extractBearerToken(request);
  if (!token) {
    throw new ServerHttpError(401, 'Vui lòng đăng nhập để tiếp tục.');
  }
  return verifyAccessToken(token);
}

export function requireAdmin(request: Request): RequestUser {
  const user = requireAuth(request);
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
    return NextResponse.json(
      { statusCode: err.statusCode, message: err.message },
      { status: err.statusCode },
    );
  }
  const message =
    err instanceof Error ? err.message : 'Đã xảy ra lỗi máy chủ.';
  return NextResponse.json(
    { statusCode: 500, message },
    { status: 500 },
  );
}
