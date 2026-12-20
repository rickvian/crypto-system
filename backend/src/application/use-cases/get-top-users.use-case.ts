import { Inject, Injectable } from '@nestjs/common';
import {
  TRANSACTION_QUERY_REPOSITORY,
  TransactionQueryRepository,
} from '../../domain/repositories/transaction-query.repository';
import { toJsonNumber } from '../../domain/value-objects/money';

export const TOP_USERS_LIMIT = 10;

export interface TopUserView {
  username: string;
  transacted_value: number;
}

/**
 * GET /top_users (FR-7): top 10 USER-role accounts ranked by total outbound transfer value,
 * including zero-transfer users and excluding ADMIN accounts.
 */
@Injectable()
export class GetTopUsersUseCase {
  constructor(
    @Inject(TRANSACTION_QUERY_REPOSITORY)
    private readonly queries: TransactionQueryRepository,
  ) {}

  async execute(): Promise<TopUserView[]> {
    const rows = await this.queries.findTopUsers(TOP_USERS_LIMIT);
    return rows.map((row) => ({
      username: row.username,
      transacted_value: toJsonNumber(row.transactedValue),
    }));
  }
}
