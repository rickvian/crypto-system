import { InsufficientBalanceError, InvalidAmountError } from '../errors/domain.errors';
import { fromUnits, MAX_STORABLE_UNITS, toUnits } from '../value-objects/money';

/**
 * Wallet entity: the balance owned by one user (each user has exactly one wallet, stored on the
 * users row). It is the single place in code that enforces the balance invariants
 * (docs/TDD.md 7.1.2):
 * - the balance never drops below 0 (debit throws InsufficientBalanceError),
 * - the balance never exceeds what DECIMAL(24,8) can store (credit throws InvalidAmountError),
 * - every credit or debit amount is an exact decimal greater than 0 with at most 8 decimal places.
 *
 * Money is held as exact bigint units of 10^-8 (domain/value-objects/money.ts), so no floating
 * point arithmetic touches a balance. Use cases load a wallet, call credit or debit, and persist the
 * result; the PostgreSQL CHECK (balance >= 0) stays as the last line of defense.
 */
export class Wallet {
  private constructor(
    readonly userId: string,
    private balanceUnits: bigint,
  ) {}

  /**
   * Rebuilds a wallet from a stored balance (exact decimal string). A negative or oversized stored
   * balance means corrupt data, so it throws a plain Error (HTTP 500) instead of a domain error.
   */
  static restore(userId: string, balance: string): Wallet {
    const units = toUnits(balance);
    if (units < 0n || units > MAX_STORABLE_UNITS) {
      throw new Error(`Stored balance out of range for user ${userId}: "${balance}"`);
    }
    return new Wallet(userId, units);
  }

  /** Current balance as a canonical exact decimal string, for example "100.5". */
  get balance(): string {
    return fromUnits(this.balanceUnits);
  }

  /** Adds amount. Throws InvalidAmountError for a bad amount or when the balance would overflow. */
  credit(amount: string): void {
    const units = Wallet.positiveUnits(amount);
    if (this.balanceUnits + units > MAX_STORABLE_UNITS) {
      throw new InvalidAmountError(
        `amount would push the balance above the maximum of ${fromUnits(MAX_STORABLE_UNITS)}`,
      );
    }
    this.balanceUnits += units;
  }

  /** Subtracts amount. Throws InsufficientBalanceError instead of letting the balance go below 0. */
  debit(amount: string): void {
    const units = Wallet.positiveUnits(amount);
    if (this.balanceUnits < units) {
      throw new InsufficientBalanceError();
    }
    this.balanceUnits -= units;
  }

  private static positiveUnits(amount: string): bigint {
    let units: bigint;
    try {
      units = toUnits(amount);
    } catch {
      throw new InvalidAmountError('amount must be a decimal with at most 8 decimal places');
    }
    if (units <= 0n) {
      throw new InvalidAmountError('amount must be greater than 0');
    }
    return units;
  }
}
