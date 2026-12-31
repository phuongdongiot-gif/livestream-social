import { Field, InputType, ObjectType } from '@nestjs/graphql';
import {
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { phoneRegex, VALIDATION_LIMITS } from 'shared';
import { UserRole } from './enums.type';

@ObjectType()
export class ReviewerModel {
  @Field()
  id: string;

  @Field()
  fullName: string;
}

@ObjectType()
export class SubmissionUserModel extends ReviewerModel {
  @Field()
  phone: string;

  @Field(() => String, { nullable: true })
  employeeCode: string | null;
}

@ObjectType()
export class UserProfileModel extends SubmissionUserModel {
  @Field(() => UserRole)
  role: UserRole;

  @Field()
  createdAt: string;
}

@ObjectType()
export class AuthPayloadModel {
  @Field()
  accessToken: string;

  @Field(() => UserProfileModel)
  user: UserProfileModel;
}

@InputType()
export class LoginGqlInput {
  @Field()
  @IsString()
  @Matches(phoneRegex, { message: 'Số điện thoại không hợp lệ' })
  phone: string;

  @Field()
  @IsString()
  @MinLength(1)
  password: string;
}

@InputType()
export class RegisterGqlInput {
  @Field()
  @IsString()
  @Matches(phoneRegex, {
    message: 'Số điện thoại không hợp lệ (bắt đầu bằng 0, 9-11 chữ số)',
  })
  phone: string;

  @Field()
  @IsString()
  @MinLength(VALIDATION_LIMITS.FULL_NAME_MIN)
  @MaxLength(VALIDATION_LIMITS.FULL_NAME_MAX)
  fullName: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(VALIDATION_LIMITS.EMPLOYEE_CODE_MAX)
  employeeCode?: string;

  @Field()
  @IsString()
  @MinLength(VALIDATION_LIMITS.PASSWORD_MIN)
  @MaxLength(VALIDATION_LIMITS.PASSWORD_MAX)
  password: string;
}
