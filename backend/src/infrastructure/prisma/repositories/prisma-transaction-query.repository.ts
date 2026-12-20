import { Injectable } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { TransactionType } from '../../../domain/entities/transaction.entity';
import {
  AdminTransactionsFilter,
  AnalyticsSummaryRaw,
  DailyVolumeRow,
  PaginatedAdminTransactionsResult,
  TopUserRow,
  TransactionQueryRepository,
  TypeBreakdownRow,
  UserTopTransactionRow,
} from '../../../domain/repositories/transaction-query.repository';
import { PrismaService } from '../prisma.service';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface RawTopTransactionRow {
  username: string;
  amount: Prisma.Decimal;
  isDebit: boolean;
}

interface RawTopUserRow {
  username: string;
  transactedValue: Prisma.Decimal;
}

interface RawTypeBreakdownRow {
  type: string;
  count: number;
  volume: Prisma.Decimal;
}

interface RawDailyVolumeRow {
  date: string;
  topupVolume: Prisma.Decimal;
  transferVolume: Prisma.Decimal;
  count: number;
}

function toDecimalString(value: Prisma.Decimal): string {
  return value.toFixed();
}

function toDomainTransactionType(value: string): TransactionType {
  return value === 'TOPUP' ? TransactionType.TOPUP : TransactionType.TRANSFER;
}

/**
 * Prisma adapter for TransactionQueryRepository. Keeps all SQL and Prisma types inside the
 * infrastructure layer and returns exact decimal strings to the application layer.
 */
@Injectable()
export class PrismaTransactionQueryRepository implements TransactionQueryRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findTopTransactionsForUser(
    userId: string,
    limit: number,
  ): Promise<UserTopTransactionRow[]> {
    if (!UUID_PATTERN.test(userId) || limit <= 0) {
      return [];
    }

    // Split debit and credit sides into two indexed branches before merging the top N rows.
    // Because from_user_id <> to_user_id is enforced by SQL CHECK, no row can appear twice.
    const rows = await this.prisma.$queryRaw<RawTopTransactionRow[]>`
      SELECT username, amount, "isDebit"
      FROM (
        (
          SELECT
            recipient.username AS username,
            t.amount AS amount,
            TRUE AS "isDebit",
            t.created_at,
            t.id
          FROM transactions t
          INNER JOIN users recipient ON recipient.id = t.to_user_id
          WHERE t.from_user_id = ${userId}::uuid
            AND t.type = 'TRANSFER'::transaction_type
          ORDER BY t.amount DESC, t.created_at DESC, t.id DESC
          LIMIT ${limit}
        )
        UNION ALL
        (
          SELECT
            sender.username AS username,
            t.amount AS amount,
            FALSE AS "isDebit",
            t.created_at,
            t.id
          FROM transactions t
          INNER JOIN users sender ON sender.id = t.from_user_id
          WHERE t.to_user_id = ${userId}::uuid
            AND t.type = 'TRANSFER'::transaction_type
          ORDER BY t.amount DESC, t.created_at DESC, t.id DESC
          LIMIT ${limit}
        )
      ) combined
      ORDER BY ABS(combined.amount) DESC, combined.created_at DESC, combined.id DESC
      LIMIT ${limit}
    `;

    return rows.map((row) => ({
      username: row.username,
      amount: toDecimalString(row.amount),
      isDebit: row.isDebit,
    }));
  }

  async findTopUsers(limit: number): Promise<TopUserRow[]> {
    if (limit <= 0) {
      return [];
    }

    const rows = await this.prisma.$queryRaw<RawTopUserRow[]>`
      SELECT
        u.username AS username,
        COALESCE(SUM(t.amount), 0) AS "transactedValue"
      FROM users u
      LEFT JOIN transactions t
        ON t.from_user_id = u.id
        AND t.type = 'TRANSFER'::transaction_type
      WHERE u.role = 'USER'::user_role
      GROUP BY u.id, u.username
      ORDER BY "transactedValue" DESC, u.username ASC
      LIMIT ${limit}
    `;

    return rows.map((row) => ({
      username: row.username,
      transactedValue: toDecimalString(row.transactedValue),
    }));
  }

  async findAdminTransactions(
    filter: AdminTransactionsFilter,
  ): Promise<PaginatedAdminTransactionsResult> {
    const where: Prisma.TransactionWhereInput = {};

    if (filter.type) {
      where.type = filter.type;
    }

    if (filter.search) {
      where.OR = [
        { fromUser: { is: { username: { contains: filter.search, mode: 'insensitive' } } } },
        { toUser: { is: { username: { contains: filter.search, mode: 'insensitive' } } } },
      ];
    }

    if (filter.fromDate || filter.toDate) {
      const createdAt: Prisma.DateTimeFilter = {};
      if (filter.fromDate) {
        createdAt.gte = filter.fromDate;
      }
      if (filter.toDate) {
        if (filter.toDate.inclusive) {
          createdAt.lte = filter.toDate.value;
        } else {
          createdAt.lt = filter.toDate.value;
        }
      }
      where.createdAt = createdAt;
    }

    const primaryOrder: Prisma.TransactionOrderByWithRelationInput =
      filter.sortBy === 'amount'
        ? { amount: filter.sortOrder }
        : filter.sortBy === 'type'
          ? { type: filter.sortOrder }
          : { createdAt: filter.sortOrder };

    const orderBy: Prisma.TransactionOrderByWithRelationInput[] = [
      primaryOrder,
      { id: filter.sortOrder },
    ];

    const [rows, total] = await Promise.all([
      this.prisma.transaction.findMany({
        where,
        orderBy,
        skip: (filter.page - 1) * filter.limit,
        take: filter.limit,
        select: {
          id: true,
          type: true,
          amount: true,
          createdAt: true,
          fromUser: { select: { username: true } },
          toUser: { select: { username: true } },
        },
      }),
      this.prisma.transaction.count({ where }),
    ]);

    return {
      data: rows.map((row) => ({
        id: row.id,
        type: toDomainTransactionType(row.type),
        amount: toDecimalString(row.amount),
        fromUsername: row.fromUser?.username ?? null,
        toUsername: row.toUser.username,
        createdAt: row.createdAt,
      })),
      total,
    };
  }

  async getAnalyticsSummary(windowStart: Date, windowEnd: Date): Promise<AnalyticsSummaryRaw> {
    const [users, rawBreakdown, rawDaily] = await Promise.all([
      this.prisma.user.count({ where: { role: Role.USER } }),
      this.prisma.$queryRaw<RawTypeBreakdownRow[]>`
        SELECT
          type::text AS type,
          COUNT(*)::int AS count,
          COALESCE(SUM(amount), 0) AS volume
        FROM transactions
        GROUP BY type
      `,
      this.prisma.$queryRaw<RawDailyVolumeRow[]>`
        SELECT
          TO_CHAR(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS date,
          COALESCE(SUM(CASE WHEN type = 'TOPUP'::transaction_type THEN amount ELSE 0 END), 0) AS "topupVolume",
          COALESCE(SUM(CASE WHEN type = 'TRANSFER'::transaction_type THEN amount ELSE 0 END), 0) AS "transferVolume",
          COUNT(*)::int AS count
        FROM transactions
        WHERE created_at >= ${windowStart}
          AND created_at < ${windowEnd}
        GROUP BY 1
        ORDER BY 1 ASC
      `,
    ]);

    const typeBreakdown: TypeBreakdownRow[] = rawBreakdown.map((row) => ({
      type: toDomainTransactionType(row.type),
      count: row.count,
      volume: toDecimalString(row.volume),
    }));

    const topupRow = typeBreakdown.find((row) => row.type === TransactionType.TOPUP);
    const transferRow = typeBreakdown.find((row) => row.type === TransactionType.TRANSFER);
    const transactions = (topupRow?.count ?? 0) + (transferRow?.count ?? 0);

    const dailyRows: DailyVolumeRow[] = rawDaily.map((row) => ({
      date: row.date,
      topupVolume: toDecimalString(row.topupVolume),
      transferVolume: toDecimalString(row.transferVolume),
      count: row.count,
    }));

    return {
      totals: {
        users,
        transactions,
        topupVolume: topupRow?.volume ?? '0',
        transferVolume: transferRow?.volume ?? '0',
      },
      dailyRows,
      typeBreakdown,
    };
  }
}
