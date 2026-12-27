import { TransactionType } from '../entities/transaction.entity';

/** DI token for the TransactionQueryRepository port. Infrastructure binds it to the Prisma adapter. */
export const TRANSACTION_QUERY_REPOSITORY = Symbol('TRANSACTION_QUERY_REPOSITORY');

export type AdminTransactionSortBy = 'createdAt' | 'amount' | 'type';

export type SortOrder = 'asc' | 'desc';

/**
 * One transfer involving the authenticated user.
 * amount is an exact positive decimal string; isDebit tells the caller whether to negate it.
 */
export interface UserTopTransactionRow {
  username: string;
  amount: string;
  isDebit: boolean;
}

/** One USER-role account with its aggregated outbound transfer value (exact decimal string). */
export interface TopUserRow {
  username: string;
  transactedValue: string;
}

/** Upper bound on created_at; date-only toDate uses an exclusive next-day bound for microsecond accuracy. */
export interface UpperDateBound {
  value: Date;
  inclusive: boolean;
}

export interface AdminTransactionsFilter {
  page: number;
  limit: number;
  search?: string;
  type?: TransactionType;
  fromDate?: Date;
  toDate?: UpperDateBound;
  sortBy: AdminTransactionSortBy;
  sortOrder: SortOrder;
}

export interface AdminTransactionRecord {
  id: string;
  type: TransactionType;
  amount: string;
  fromUsername: string | null;
  toUsername: string;
  createdAt: Date;
}

export interface PaginatedAdminTransactionsResult {
  data: AdminTransactionRecord[];
  total: number;
}

export interface AnalyticsTotalsRecord {
  users: number;
  transactions: number;
  topupVolume: string;
  transferVolume: string;
}

export interface DailyVolumeRow {
  /** UTC calendar date in YYYY-MM-DD format. */
  date: string;
  topupVolume: string;
  transferVolume: string;
  count: number;
}

export interface TypeBreakdownRow {
  type: TransactionType;
  count: number;
  volume: string;
}

export interface AnalyticsSummaryRaw {
  totals: AnalyticsTotalsRecord;
  /** Sparse rows for UTC days that have at least one transaction in [windowStart, windowEnd). */
  dailyRows: DailyVolumeRow[];
  typeBreakdown: TypeBreakdownRow[];
}

/** Read-only query port for Phase 4 Stoplight reports and admin dashboard views. */
export interface TransactionQueryRepository {
  findTopTransactionsForUser(userId: string, limit: number): Promise<UserTopTransactionRow[]>;
  findTopUsers(limit: number): Promise<TopUserRow[]>;
  findAdminTransactions(filter: AdminTransactionsFilter): Promise<PaginatedAdminTransactionsResult>;
  getAnalyticsSummary(windowStart: Date, windowEnd: Date): Promise<AnalyticsSummaryRaw>;
}
