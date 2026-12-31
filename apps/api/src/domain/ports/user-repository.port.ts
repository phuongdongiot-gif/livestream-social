import { AdminUserListItemDto, UserRole } from 'shared';

export const USER_REPOSITORY_PORT = Symbol('USER_REPOSITORY_PORT');

export interface DomainUserRecord {
  id: string;
  phone: string;
  fullName: string;
  employeeCode: string | null;
  role: UserRole;
  passwordHash: string;
  tokenVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateUserRepoInput {
  phone: string;
  fullName: string;
  employeeCode: string | null;
  role: UserRole;
  passwordHash: string;
}

export interface UpdateUserRepoInput {
  phone: string;
  fullName: string;
  employeeCode: string | null;
  role: UserRole;
  revokeSessions?: boolean;
}

export interface DeleteUserRepoResult {
  deletedSubmissionsCount: number;
  imageUrls: string[];
}

export interface UserRepositoryPort {
  findByPhone(phone: string): Promise<DomainUserRecord | null>;
  findById(id: string): Promise<DomainUserRecord | null>;
  countByRole(role: UserRole): Promise<number>;
  create(input: CreateUserRepoInput): Promise<DomainUserRecord>;
  updateProfile(
    userId: string,
    input: UpdateUserRepoInput,
  ): Promise<DomainUserRecord>;
  updatePasswordHash(userId: string, passwordHash: string): Promise<number>;
  deleteUserAndCollectAssets(userId: string): Promise<DeleteUserRepoResult>;
  listUsersWithStats(
    search?: string,
    role?: UserRole,
  ): Promise<AdminUserListItemDto[]>;
}
