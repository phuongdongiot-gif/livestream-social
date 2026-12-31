import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import {
  AuthResponse,
  ChangePasswordResultDto,
  UserProfile,
  UserRole,
} from 'shared';
import {
  DOMAIN_EVENTS,
  UserRegisteredEvent,
} from '../../domain/events/domain-events';
import {
  EVENT_BUS_PORT,
  EventBusPort,
} from '../../domain/ports/event-bus.port';
import {
  DomainUserRecord,
  USER_REPOSITORY_PORT,
  UserRepositoryPort,
} from '../../domain/ports/user-repository.port';
import { CacheService } from '../../infrastructure/cache/cache.service';
import {
  ChangePasswordDto,
  LoginDto,
  RegisterDto,
} from '../../presentation/auth/dto/auth.dto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @Inject(USER_REPOSITORY_PORT)
    private readonly userRepository: UserRepositoryPort,
    @Inject(EVENT_BUS_PORT)
    private readonly eventBus: EventBusPort,
    private readonly jwtService: JwtService,
    @Optional() private readonly cache?: CacheService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const normalizedPhone = dto.phone.trim();
    const existing = await this.userRepository.findByPhone(normalizedPhone);

    if (existing) {
      this.logger.warn(
        `[Task:Register] Rejected duplicate phone=${normalizedPhone}`,
      );
      throw new ConflictException('Số điện thoại này đã được đăng ký');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.userRepository.create({
      phone: normalizedPhone,
      fullName: dto.fullName.trim(),
      employeeCode: dto.employeeCode?.trim() || null,
      role: UserRole.CONTESTANT,
      passwordHash,
    });

    this.logger.log(
      `[Task:Register] Created contestant id=${user.id} phone=${user.phone} name="${user.fullName}"`,
    );

    this.eventBus.publish(
      DOMAIN_EVENTS.USER_REGISTERED,
      new UserRegisteredEvent(user.id, user.phone, user.fullName),
    );

    return this.buildAuthResponse(user);
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const normalizedPhone = dto.phone.trim();
    const user = await this.userRepository.findByPhone(normalizedPhone);

    if (!user) {
      this.logger.warn(
        `[Task:Login] Failed — account not found phone=${normalizedPhone}`,
      );
      throw new UnauthorizedException('Số điện thoại hoặc mật khẩu không đúng');
    }

    const isPasswordValid = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );
    if (!isPasswordValid) {
      this.logger.warn(
        `[Task:Login] Failed — invalid password phone=${normalizedPhone}`,
      );
      throw new UnauthorizedException('Số điện thoại hoặc mật khẩu không đúng');
    }

    this.logger.log(
      `[Task:Login] Authenticated user="${user.fullName}" phone=${user.phone} role=${user.role}`,
    );

    return this.buildAuthResponse(user);
  }

  async getProfile(userId: string): Promise<UserProfile> {
    const user = await this.userRepository.findById(userId);

    if (!user) {
      throw new UnauthorizedException('Không tìm thấy tài khoản');
    }

    return {
      id: user.id,
      phone: user.phone,
      fullName: user.fullName,
      employeeCode: user.employeeCode,
      role: user.role,
      createdAt: user.createdAt.toISOString(),
    };
  }

  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
  ): Promise<ChangePasswordResultDto> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new UnauthorizedException('Không tìm thấy tài khoản');
    }

    const isCurrentValid = await bcrypt.compare(
      dto.currentPassword,
      user.passwordHash,
    );
    if (!isCurrentValid) {
      throw new BadRequestException('Mật khẩu hiện tại không chính xác');
    }

    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException(
        'Mật khẩu mới phải khác mật khẩu hiện tại',
      );
    }

    const nextHash = await bcrypt.hash(dto.newPassword, 10);
    const nextTokenVersion = await this.userRepository.updatePasswordHash(
      user.id,
      nextHash,
    );
    await this.cache?.invalidateAuthUser(user.id);
    this.logger.log(
      `[Task:ChangePassword] Updated password & revoked old sessions for phone=${user.phone} (tokenVersion=${nextTokenVersion})`,
    );
    const freshToken = this.jwtService.sign({
      sub: user.id,
      phone: user.phone,
      role: user.role,
      tv: nextTokenVersion,
    });

    return {
      success: true,
      message:
        'Đổi mật khẩu thành công! Tất cả phiên đăng nhập cũ trên thiết bị khác đã được thu hồi.',
      accessToken: freshToken,
    };
  }

  private buildAuthResponse(user: DomainUserRecord): AuthResponse {
    const payload = {
      sub: user.id,
      phone: user.phone,
      role: user.role,
      tv: user.tokenVersion,
    };

    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      user: {
        id: user.id,
        phone: user.phone,
        fullName: user.fullName,
        employeeCode: user.employeeCode,
        role: user.role,
        createdAt: user.createdAt.toISOString(),
      },
    };
  }
}
