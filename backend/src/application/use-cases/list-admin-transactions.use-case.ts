import { Inject, Injectable } from '@nestjs/common';
import { TransactionType } from '../../domain/entities/transaction.entity';
import { parseDateRange } from '../../domain/policies/date-range.policy';
import {
  AdminTransactionSortBy,
  SortOrder,
  TRANSACTION_QUERY_REPOSITORY,
  TransactionQueryRepository,
} from '../../domain/repositories/transaction-query.repository';
import { toJsonNumber } from '../../domain/value-objects/money';

export interface ListAdminTransactionsInput {
  page?: number;
  limit?: number;
  search?: string;
  type?: TransactionType;
  fromDate?: string;
  toDate?: string;
  sortBy?: AdminTransactionSortBy;
  sortOrder?: SortOrder;
}

export interface AdminTransactionView {
  id: string;
  type: TransactionType;
  amount: number;
  fromUsername: string | null;
  toUsername: string;
  createdAt: string;
}

export interface PaginationMetaView {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedAdminTransactionsView {
  data: AdminTransactionView[];
  meta: PaginationMetaView;
}

/**
 * GET /admin/transactions: paginated, searchable, filterable, and stably sortable ledger list
 * for the admin dashboard.
 */
@Injectable()
export class ListAdminTransactionsUseCase {
  constructor(
    @Inject(TRANSACTION_QUERY_REPOSITORY)
    private readonly queries: TransactionQueryRepository,
  ) {}

  async execute(input: ListAdminTransactionsInput = {}): Promise<PaginatedAdminTransactionsView> {
    const page = input.page ?? 1;
    const limit = input.limit ?? 10;
    const sortBy = input.sortBy ?? 'createdAt';
    const sortOrder = input.sortOrder ?? 'desc';
    const trimmedSearch = input.search?.trim();
    const search = trimmedSearch && trimmedSearch.length > 0 ? trimmedSearch : undefined;
    const { fromDate, toDate } = parseDateRange(input.fromDate, input.toDate);

    const { data, total } = await this.queries.findAdminTransactions({
      page,
      limit,
      search,
      type: input.type,
      fromDate,
      toDate,
      sortBy,
      sortOrder,
    });

    return {
      data: data.map((row) => ({
        id: row.id,
        type: row.type,
        amount: toJsonNumber(row.amount),
        fromUsername: row.fromUsername,
        toUsername: row.toUsername,
        createdAt: row.createdAt.toISOString(),
      })),
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }
}
