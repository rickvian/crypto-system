import { Inject, Injectable } from '@nestjs/common';
import {
  TRANSACTION_QUERY_REPOSITORY,
  TransactionQueryRepository,
} from '../../domain/repositories/transaction-query.repository';
import { toJsonNumber } from '../../domain/value-objects/money';

export const TOP_TRANSACTIONS_LIMIT = 10;

export interface TopTransactionView {
  username: string;
  amount: number;
}

/**
 * GET /top_transactions_per_user (FR-6): top 10 TRANSFER rows involving the caller, ordered by
 * absolute value DESC, with debits returned as negative JSON numbers.
 */
@Injectable()
export class GetTopTransactionsPerUserUseCase {
  constructor(
    @Inject(TRANSACTION_QUERY_REPOSITORY)
    private readonly queries: TransactionQueryRepository,
  ) {}

  async execute(userId: string): Promise<TopTransactionView[]> {
    const rows = await this.queries.findTopTransactionsForUser(userId, TOP_TRANSACTIONS_LIMIT);
    return rows.map((row) => {
      const value = toJsonNumber(row.amount);
      return {
        username: row.username,
        amount: row.isDebit ? -value : value,
      };
    });
  }
}
