import { z } from 'zod';
import { UserRole } from '../enums';
import {
  employeeCodeSchema,
  fullNameSchema,
  loginPasswordSchema,
  loginPhoneSchema,
  phoneSchema,
  registerPasswordSchema,
} from './primitives.schema';

export const registerSchema = z.object({
  phone: phoneSchema,
  fullName: fullNameSchema,
  employeeCode: employeeCodeSchema,
  password: registerPasswordSchema,
});

export const loginSchema = z.object({
  phone: loginPhoneSchema,
  password: loginPasswordSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: loginPasswordSchema,
  newPassword: registerPasswordSchema,
});

export const adminResetPasswordSchema = z.object({
  newPassword: registerPasswordSchema,
});

export const adminCreateUserSchema = z.object({
  phone: phoneSchema,
  fullName: fullNameSchema,
  employeeCode: employeeCodeSchema,
  role: z.nativeEnum(UserRole).default(UserRole.CONTESTANT),
  password: registerPasswordSchema,
});

export const adminUpdateUserSchema = z.object({
  phone: phoneSchema,
  fullName: fullNameSchema,
  employeeCode: employeeCodeSchema,
  role: z.nativeEnum(UserRole),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type AdminResetPasswordInput = z.infer<typeof adminResetPasswordSchema>;
export type AdminCreateUserInput = z.infer<typeof adminCreateUserSchema>;
export type AdminUpdateUserInput = z.infer<typeof adminUpdateUserSchema>;

export interface ReviewerSummary {
  id: string;
  fullName: string;
}

export interface UserSummary extends ReviewerSummary {
  phone: string;
  employeeCode: string | null;
}

export interface UserProfile extends UserSummary {
  role: UserRole;
  createdAt: string;
}

export interface AdminUserListItemDto extends UserProfile {
  submissionsCount: number;
  approvedSessionsCount: number;
}

export interface AdminResetPasswordResultDto {
  success: boolean;
  userId: string;
  phone: string;
  fullName: string;
  message: string;
}

export interface AdminDeleteUserResultDto {
  success: boolean;
  userId: string;
  phone: string;
  fullName: string;
  deletedSubmissionsCount: number;
  message: string;
}

export interface ChangePasswordResultDto {
  success: boolean;
  message: string;
  accessToken?: string;
}

export interface AuthResponse {
  accessToken: string;
  user: UserProfile;
}
