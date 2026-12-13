import { Injectable } from '@nestjs/common';
import { Prisma, TransactionType } from '@prisma/client';
import {
  LockedWallet,
  WalletRepository,
  WalletTransactionScope,
} from '../../../domain/repositories/wallet.repository';
import { PrismaService } from '../prisma.service';

/** users.id is a PostgreSQL UUID; other strings would make Prisma throw instead of finding nothing. */
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Interactive transaction limits. Prisma's defaults (maxWait 2 s, timeout 5 s) are tight for a
 * burst of transfers queueing on one locked row, so both are raised; a stuck transaction still
 * fails and rolls back instead of holding locks forever.
 */
export const WALLET_TRANSACTION_OPTIONS = { maxWait: 10_000, timeout: 15_000 } as const;

interface LockedRow {
  id: string;
  balance: Prisma.Decimal;
}

/** Prisma Decimal to an exact plain decimal string (toFixed never uses exponent notation). */
function toDecimalString(value: Prisma.Decimal): string {
  return value.toFixed();
}

/** WalletTransactionScope bound to one Prisma interactive transaction client. */
class PrismaWalletTransactionScope implements WalletTransactionScope {
  constructor(private readonly tx: Prisma.TransactionClient) {}

  async findUserIdByUsername(username: string): Promise<string | null> {
    const row = await this.tx.user.findUnique({ where: { username }, select: { id: true } });
    return row?.id ?? null;
  }

  async lockWallets(userIds: readonly string[]): Promise<LockedWallet[]> {
    const ids = [...new Set(userIds)].filter((id) => UUID_PATTERN.test(id));
    if (ids.length === 0) {
      return [];
    }
    // ORDER BY id puts the sort below the row-locking step, so rows are locked in ascending id
    // order. Every transfer takes its two locks in the same order, which rules out deadlocks.
    const rows = await this.tx.$queryRaw<LockedRow[]>`
      SELECT id::text AS id, balance
      FROM users
      WHERE id IN (${Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`))})
      ORDER BY id ASC
      FOR UPDATE`;
    return rows.map((row) => ({ userId: row.id, balance: toDecimalString(row.balance) }));
  }

  async credit(userId: string, amount: string): Promise<void> {
    await this.tx.user.update({
      where: { id: userId },
      data: { balance: { increment: new Prisma.Decimal(amount) } },
    });
  }

  async debit(userId: string, amount: string): Promise<void> {
    await this.tx.user.update({
      where: { id: userId },
      data: { balance: { decrement: new Prisma.Decimal(amount) } },
    });
  }

  async recordTopup(toUserId: string, amount: string): Promise<void> {
    await this.tx.transaction.create({
      data: { type: TransactionType.TOPUP, amount: new Prisma.Decimal(amount), toUserId },
    });
  }

  async recordTransfer(fromUserId: string, toUserId: string, amount: string): Promise<void> {
    await this.tx.transaction.create({
      data: {
        type: TransactionType.TRANSFER,
        amount: new Prisma.Decimal(amount),
        fromUserId,
        toUserId,
      },
    });
  }
}

/**
 * Prisma adapter for the WalletRepository port. Each runInTransaction call is one PostgreSQL
 * transaction (READ COMMITTED plus explicit row locks); Prisma types never leave this file.
 */
@Injectable()
export class PrismaWalletRepository implements WalletRepository {
  constructor(private readonly prisma: PrismaService) {}

  async getBalance(userId: string): Promise<string | null> {
    if (!UUID_PATTERN.test(userId)) {
      return null;
    }
    const row = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { balance: true },
    });
    return row ? toDecimalString(row.balance) : null;
  }

  runInTransaction<T>(work: (scope: WalletTransactionScope) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(
      (tx) => work(new PrismaWalletTransactionScope(tx)),
      WALLET_TRANSACTION_OPTIONS,
    );
  }
}
