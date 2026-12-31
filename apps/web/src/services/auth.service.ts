import {
  AuthResponse,
  ChangePasswordInput,
  ChangePasswordResultDto,
  LoginInput,
  RegisterInput,
  UserProfile,
} from 'shared';
import { graphqlRequest } from './graphql-client';
import {
  LOGIN_MUTATION,
  ME_QUERY,
  REGISTER_MUTATION,
} from './graphql-operations';
import { httpClient } from './http-client';

export const authService = {
  async register(payload: RegisterInput): Promise<AuthResponse> {
    const data = await graphqlRequest<{ register: AuthResponse }>(
      REGISTER_MUTATION,
      {
        input: {
          phone: payload.phone,
          fullName: payload.fullName,
          employeeCode: payload.employeeCode || undefined,
          password: payload.password,
        },
      },
    );
    return data.register;
  },

  async login(payload: LoginInput): Promise<AuthResponse> {
    const data = await graphqlRequest<{ login: AuthResponse }>(LOGIN_MUTATION, {
      input: {
        phone: payload.phone,
        password: payload.password,
      },
    });
    return data.login;
  },

  async getMe(): Promise<UserProfile> {
    const data = await graphqlRequest<{ me: UserProfile }>(ME_QUERY);
    return data.me;
  },

  async changePassword(
    payload: ChangePasswordInput,
  ): Promise<ChangePasswordResultDto> {
    const { data } = await httpClient.post<ChangePasswordResultDto>(
      '/api/auth/change-password',
      payload,
    );
    return data;
  },
};
