import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { phoneRegex, VALIDATION_LIMITS } from 'shared';

export class RegisterDto {
  @ApiProperty({ example: '0987654321' })
  @IsString()
  @Matches(phoneRegex, {
    message: 'Số điện thoại không hợp lệ (bắt đầu bằng 0, 9-11 chữ số)',
  })
  phone: string;

  @ApiProperty({ example: 'Nguyễn Văn A' })
  @IsString()
  @MinLength(VALIDATION_LIMITS.FULL_NAME_MIN, {
    message: `Họ tên phải có ít nhất ${VALIDATION_LIMITS.FULL_NAME_MIN} ký tự`,
  })
  @MaxLength(VALIDATION_LIMITS.FULL_NAME_MAX)
  fullName: string;

  @ApiPropertyOptional({ example: 'NV-201' })
  @IsOptional()
  @IsString()
  @MaxLength(VALIDATION_LIMITS.EMPLOYEE_CODE_MAX)
  employeeCode?: string;

  @ApiProperty({ example: 'MatKhau@123' })
  @IsString()
  @MinLength(VALIDATION_LIMITS.PASSWORD_MIN, {
    message: `Mật khẩu phải có ít nhất ${VALIDATION_LIMITS.PASSWORD_MIN} ký tự`,
  })
  @MaxLength(VALIDATION_LIMITS.PASSWORD_MAX)
  password: string;
}

export class LoginDto {
  @ApiProperty({ example: '0900000000' })
  @IsString()
  @Matches(phoneRegex, { message: 'Số điện thoại không hợp lệ' })
  phone: string;

  @ApiProperty({ example: 'Admin@123' })
  @IsString()
  @MinLength(1, { message: 'Vui lòng nhập mật khẩu' })
  password: string;
}

export class ChangePasswordDto {
  @ApiProperty({ example: 'Admin@123' })
  @IsString()
  @MinLength(1, { message: 'Vui lòng nhập mật khẩu hiện tại' })
  currentPassword: string;

  @ApiProperty({ example: 'MatKhauMoi@2026' })
  @IsString()
  @MinLength(VALIDATION_LIMITS.PASSWORD_MIN, {
    message: `Mật khẩu mới phải có ít nhất ${VALIDATION_LIMITS.PASSWORD_MIN} ký tự`,
  })
  @MaxLength(VALIDATION_LIMITS.PASSWORD_MAX)
  newPassword: string;
}
