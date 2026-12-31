import { Inject, Injectable, Optional, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UserRole } from 'shared';
import {
  USER_REPOSITORY_PORT,
  UserRepositoryPort,
} from '../../domain/ports/user-repository.port';
import { CacheService } from '../../infrastructure/cache/cache.service';
import { AuthenticatedUser } from './current-user.decorator';
import { resolveJwtSecret } from './jwt-secret.util';

export interface JwtPayload {
  sub: string;
  phone: string;
  role: UserRole;
  tv?: number;
}

interface CachedAuthUser {
  id: string;
  phone: string;
  fullName: string;
  employeeCode: string | null;
  role: UserRole;
  tokenVersion: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  private readonly authCacheTtlSeconds = 30;

  constructor(
    configService: ConfigService,
    @Inject(USER_REPOSITORY_PORT)
    private readonly userRepository: UserRepositoryPort,
    @Optional() private readonly cache?: CacheService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: resolveJwtSecret(configService),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    const loadUser = async (): Promise<CachedAuthUser | null> => {
      const record = await this.userRepository.findById(payload.sub);
      if (!record) return null;
      return {
        id: record.id,
        phone: record.phone,
        fullName: record.fullName,
        employeeCode: record.employeeCode,
        role: record.role,
        tokenVersion: record.tokenVersion,
      };
    };

    const user = this.cache
      ? await this.cache.getOrSet<CachedAuthUser | null>(
          `auth:user:${payload.sub}`,
          this.authCacheTtlSeconds,
          loadUser,
          (cached) => Boolean(cached && typeof cached.tokenVersion === 'number'),
        )
      : await loadUser();

    if (!user) {
      throw new UnauthorizedException(
        'Tài khoản không tồn tại hoặc đã bị vô hiệu hóa',
      );
    }

    const tokenVersion = typeof payload.tv === 'number' ? payload.tv : 0;
    if (tokenVersion !== user.tokenVersion) {
      throw new UnauthorizedException(
        'Phiên đăng nhập đã bị thu hồi do mật khẩu vừa được thay đổi. Vui lòng đăng nhập lại.',
      );
    }

    return {
      id: user.id,
      phone: user.phone,
      fullName: user.fullName,
      employeeCode: user.employeeCode,
      role: user.role,
    };
  }
}
