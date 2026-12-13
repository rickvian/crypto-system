/** DI token for the WalletRepository port. Infrastructure binds it to the Prisma adapter. */
export const WALLET_REPOSITORY = Symbol('WALLET_REPOSITORY');

/**
 * A wallet row locked for the rest of the surrounding transaction.
 * balance is an exact decimal string (for example "100.5"), never a float.
 */
export interface LockedWallet {
  userId: string;
  balance: string;
}

/**
 * Operations available inside one database transaction. Everything done through a scope commits
 * together or rolls back together. Amounts are exact, positive decimal strings.
 */
export interface WalletTransactionScope {
  /** Resolves a username to a user id without locking, or null when it does not exist. */
  findUserIdByUsername(username: string): Promise<string | null>;
  /**
   * Locks the given users' rows (SELECT ... FOR UPDATE) in ascending id order, so two
   * transactions touching the same pair of wallets always lock them in the same order and
   * cannot deadlock. Missing users are left out of the result.
   */
  lockWallets(userIds: readonly string[]): Promise<LockedWallet[]>;
  /** balance = balance + amount */
  credit(userId: string, amount: string): Promise<void>;
  /** balance = balance - amount (the database CHECK (balance >= 0) is the last line of defense) */
  debit(userId: string, amount: string): Promise<void>;
  /** Inserts a TOPUP ledger row (no sender). */
  recordTopup(toUserId: string, amount: string): Promise<void>;
  /** Inserts a TRANSFER ledger row. */
  recordTransfer(fromUserId: string, toUserId: string, amount: string): Promise<void>;
}

/** Persistence port for wallet balances and the ledger. */
export interface WalletRepository {
  /** Current balance as an exact decimal string, or null when the user does not exist. */
  getBalance(userId: string): Promise<string | null>;
  /** Runs work inside one database transaction; any thrown error rolls everything back. */
  runInTransaction<T>(work: (scope: WalletTransactionScope) => Promise<T>): Promise<T>;
}
