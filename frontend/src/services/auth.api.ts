import { AxiosInstance } from 'axios';
import { AuthUser, LoginRequest, LoginResponse, RequestOptions } from '../types/api';

export interface AuthApi {
  login(payload: LoginRequest, options?: RequestOptions): Promise<LoginResponse>;
  getMe(options?: RequestOptions): Promise<AuthUser>;
}

export function createAuthApi(client: AxiosInstance): AuthApi {
  return {
    async login(payload: LoginRequest, options?: RequestOptions): Promise<LoginResponse> {
      const response = await client.post<LoginResponse>('/auth/login', payload, {
        signal: options?.signal,
      });
      return response.data;
    },

    async getMe(options?: RequestOptions): Promise<AuthUser> {
      const response = await client.get<AuthUser>('/auth/me', {
        signal: options?.signal,
      });
      return response.data;
    },
  };
}
