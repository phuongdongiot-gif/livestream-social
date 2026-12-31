import type {
  AdminCreateUserInput,
  AdminDeleteUserResultDto,
  AdminResetPasswordInput,
  AdminResetPasswordResultDto,
  AdminUpdateUserInput,
  AdminUserListItemDto,
  AuthResponse,
  ChangePasswordInput,
  ChangePasswordResultDto,
  LoginInput,
  RegisterInput,
  UserProfile,
  UserRole,
} from 'shared';

export type {
  AdminCreateUserInput,
  AdminDeleteUserResultDto,
  AdminResetPasswordInput,
  AdminResetPasswordResultDto,
  AdminUpdateUserInput,
  AdminUserListItemDto,
  AuthResponse,
  ChangePasswordInput,
  ChangePasswordResultDto,
  LoginInput,
  RegisterInput,
  UserProfile,
  UserRole,
};

export interface AuthContextValue {
  user: UserProfile | null;
  isLoading: boolean;
  setSession: (auth: AuthResponse) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

export interface JwtUserPayload {
  sub: string;
  phone: string;
  role: UserRole;
  tv?: number;
}

export interface RequestUser {
  id: string;
  phone: string;
  role: UserRole;
}
