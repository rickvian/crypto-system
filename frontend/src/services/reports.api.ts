import { AxiosInstance } from 'axios';
import { RequestOptions, TopUser } from '../types/api';

export interface ReportsApi {
  getTopUsers(options?: RequestOptions): Promise<TopUser[]>;
}

export function createReportsApi(client: AxiosInstance): ReportsApi {
  return {
    async getTopUsers(options?: RequestOptions): Promise<TopUser[]> {
      const response = await client.get<TopUser[]>('/top_users', {
        signal: options?.signal,
      });
      return response.data;
    },
  };
}
