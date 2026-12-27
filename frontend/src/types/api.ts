export type Role = 'USER' | 'ADMIN';

export type TransactionType = 'TOPUP' | 'TRANSFER';

export type AdminTransactionSortBy = 'createdAt' | 'amount' | 'type';

export type SortOrder = 'asc' | 'desc';

export interface AuthUser {
  id: string;
  username: string;
  role: Role;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
}

export interface AdminTransaction {
  id: string;
  type: TransactionType;
  amount: number;
  fromUsername: string | null;
  toUsername: string;
  createdAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdminTransactionsResponse {
  data: AdminTransaction[];
  meta: PaginationMeta;
}

export interface AdminTransactionsQuery {
  page?: number;
  limit?: number;
  search?: string;
  type?: TransactionType;
  fromDate?: string;
  toDate?: string;
  sortBy?: AdminTransactionSortBy;
  sortOrder?: SortOrder;
}

export interface AnalyticsTotals {
  users: number;
  transactions: number;
  topupVolume: number;
  transferVolume: number;
}

export interface DailyVolumePoint {
  date: string;
  topupVolume: number;
  transferVolume: number;
  count: number;
}

export interface TypeBreakdownPoint {
  type: TransactionType;
  count: number;
  volume: number;
}

export interface AdminAnalyticsSummary {
  totals: AnalyticsTotals;
  dailyVolume: DailyVolumePoint[];
  typeBreakdown: TypeBreakdownPoint[];
}

export interface AnalyticsSummaryQuery {
  days?: number;
}

export interface TopUser {
  username: string;
  transacted_value: number;
}

export interface ApiError {
  statusCode: number;
  message: string | string[];
  error?: string;
}

export interface RequestOptions {
  signal?: AbortSignal;
}
