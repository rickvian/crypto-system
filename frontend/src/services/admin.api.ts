import { AxiosInstance } from 'axios';
import {
  AdminAnalyticsSummary,
  AdminTransactionsQuery,
  AdminTransactionsResponse,
  AnalyticsSummaryQuery,
  RequestOptions,
  TopUser,
} from '../types/api';

export interface AdminApi {
  listTransactions(
    query: AdminTransactionsQuery,
    options?: RequestOptions,
  ): Promise<AdminTransactionsResponse>;
  getAnalyticsSummary(
    query?: AnalyticsSummaryQuery,
    options?: RequestOptions,
  ): Promise<AdminAnalyticsSummary>;
  /** GET /top_users: top 10 users by outbound transfer value, for the Overview chart. */
  getTopUsers(options?: RequestOptions): Promise<TopUser[]>;
}

function buildTransactionParams(query: AdminTransactionsQuery): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  if (query.page !== undefined) params.page = query.page;
  if (query.limit !== undefined) params.limit = query.limit;
  if (query.search && query.search.trim().length > 0) params.search = query.search.trim();
  if (query.type) params.type = query.type;
  if (query.fromDate) params.fromDate = query.fromDate;
  if (query.toDate) params.toDate = query.toDate;
  if (query.sortBy) params.sortBy = query.sortBy;
  if (query.sortOrder) params.sortOrder = query.sortOrder;
  return params;
}

export function createAdminApi(client: AxiosInstance): AdminApi {
  return {
    async listTransactions(
      query: AdminTransactionsQuery,
      options?: RequestOptions,
    ): Promise<AdminTransactionsResponse> {
      const response = await client.get<AdminTransactionsResponse>('/admin/transactions', {
        params: buildTransactionParams(query),
        signal: options?.signal,
      });
      return response.data;
    },

    async getAnalyticsSummary(
      query?: AnalyticsSummaryQuery,
      options?: RequestOptions,
    ): Promise<AdminAnalyticsSummary> {
      const params = query?.days !== undefined ? { days: query.days } : undefined;
      const response = await client.get<AdminAnalyticsSummary>('/admin/analytics/summary', {
        params,
        signal: options?.signal,
      });
      return response.data;
    },

    async getTopUsers(options?: RequestOptions): Promise<TopUser[]> {
      const response = await client.get<TopUser[]>('/top_users', {
        signal: options?.signal,
      });
      return response.data;
    },
  };
}
