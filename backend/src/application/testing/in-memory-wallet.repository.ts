import {
  LockedWallet,
  WalletRepository,
  WalletTransactionScope,
} from '../../domain/repositories/wallet.repository';
import { fromUnits, toUnits } from '../../domain/value-objects/money';

export interface LedgerEntry {
  type: 'TOPUP' | 'TRANSFER';
  fromUserId: string | null;
  toUserId: string;
  amount: string;
}

interface StoredUser {
  id: string;
  username: string;
  balance: string;
}

/**
 * Test double for the WalletRepository port used by the use-case unit tests. It keeps a working
 * copy per transaction and commits it only when the work succeeds, mirroring rollback semantics.
 * Lock order is recorded so tests can assert ascending id order.
 */
export class InMemoryWalletRepository implements WalletRepository {
  readonly ledger: LedgerEntry[] = [];
  readonly lockCalls: string[][] = [];
  private users = new Map<string, StoredUser>();

  addUser(id: string, username: string, balance = '0'): void {
    this.users.set(id, { id, username, balance });
  }

  removeUser(id: string): void {
    this.users.delete(id);
  }

  balanceOf(id: string): string | undefined {
    return this.users.get(id)?.balance;
  }

  getBalance(userId: string): Promise<string | null> {
    return Promise.resolve(this.users.get(userId)?.balance ?? null);
  }

  async runInTransaction<T>(work: (scope: WalletTransactionScope) => Promise<T>): Promise<T> {
    const draft = new Map([...this.users].map(([id, user]) => [id, { ...user }]));
    const pending: LedgerEntry[] = [];
    const adjust = (userId: string, delta: bigint): Promise<void> => {
      const user = draft.get(userId);
      if (!user) throw new Error(`unknown user ${userId}`);
      const next = toUnits(user.balance) + delta;
      if (next < 0n) throw new Error('CHECK (balance >= 0) violated');
      user.balance = fromUnits(next);
      return Promise.resolve();
    };
    const scope: WalletTransactionScope = {
      findUserIdByUsername: (username) =>
        Promise.resolve([...draft.values()].find((u) => u.username === username)?.id ?? null),
      lockWallets: (ids) => {
        const ordered = [...new Set(ids)].sort();
        this.lockCalls.push(ordered);
        const locked: LockedWallet[] = ordered
          .map((id) => draft.get(id))
          .filter((u): u is StoredUser => u !== undefined)
          .map((u) => ({ userId: u.id, balance: u.balance }));
        return Promise.resolve(locked);
      },
      credit: (userId, amount) => adjust(userId, toUnits(amount)),
      debit: (userId, amount) => adjust(userId, -toUnits(amount)),
      recordTopup: (toUserId, amount) => {
        pending.push({ type: 'TOPUP', fromUserId: null, toUserId, amount });
        return Promise.resolve();
      },
      recordTransfer: (fromUserId, toUserId, amount) => {
        pending.push({ type: 'TRANSFER', fromUserId, toUserId, amount });
        return Promise.resolve();
      },
    };
    const result = await work(scope);
    this.users = draft;
    this.ledger.push(...pending);
    return result;
  }
}
