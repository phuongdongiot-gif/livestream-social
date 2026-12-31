import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UserRole } from 'shared';
import {
  USER_REPOSITORY_PORT,
  UserRepositoryPort,
} from '../../domain/ports/user-repository.port';
import { AuthenticatedUser } from './current-user.decorator';
import { resolveJwtSecret } from './jwt-secret.util';

export interface JwtPayload {
  sub: string;
  phone: string;
  role: UserRole;
  tv?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    @Inject(USER_REPOSITORY_PORT)
    private readonly userRepository: UserRepositoryPort,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: resolveJwtSecret(configService),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    const user = await this.userRepository.findById(payload.sub);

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
