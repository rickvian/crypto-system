import { InsufficientBalanceError } from '../errors/insufficient-balance.error';
import { InvalidAmountError } from '../errors/invalid-amount.error';
import {
  decimalPlaces,
  fromUnits,
  MAX_STORABLE_UNITS,
  MONEY_SCALE,
  numberToDecimal,
  toUnits,
} from '../value-objects/money';

/** Stoplight: only topup values below 10000000 are allowed (exclusive maximum). */
export const TOPUP_MAX_EXCLUSIVE = 10_000_000;

const TOPUP_MAX_UNITS = toUnits(String(TOPUP_MAX_EXCLUSIVE));

/**
 * Shared amount rules: a finite JSON number, greater than 0, at most 8 decimal places.
 * Returns the exact canonical decimal string. The DTOs check the same rules for friendly 400
 * messages; this policy is the authority, so use cases stay safe without the HTTP layer.
 */
function parsePositiveAmount(value: unknown): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new InvalidAmountError('amount must be a finite number');
  }
  const decimal = numberToDecimal(value);
  // Counted on the exact decimal form, so exponent inputs such as 1e-9 are caught too.
  if (decimalPlaces(decimal) > MONEY_SCALE) {
    throw new InvalidAmountError(`amount must have at most ${MONEY_SCALE} decimal places`);
  }
  if (toUnits(decimal) <= 0n) {
    throw new InvalidAmountError('amount must be greater than 0');
  }
  return decimal;
}

/** POST /topup: 0 < amount < 10000000 with at most 8 decimal places. */
export function parseTopupAmount(value: unknown): string {
  const amount = parsePositiveAmount(value);
  if (toUnits(amount) >= TOPUP_MAX_UNITS) {
    throw new InvalidAmountError(`amount must be less than ${TOPUP_MAX_EXCLUSIVE}`);
  }
  return amount;
}

/** POST /transfer: amount > 0 with at most 8 decimal places; the balance is the only upper limit. */
export function parseTransferAmount(value: unknown): string {
  return parsePositiveAmount(value);
}

/** Throws InsufficientBalanceError unless balance >= amount (exact comparison). */
export function assertSufficientBalance(balance: string, amount: string): void {
  if (toUnits(balance) < toUnits(amount)) {
    throw new InsufficientBalanceError();
  }
}

/**
 * Throws InvalidAmountError when crediting amount would exceed what DECIMAL(24,8) can store,
 * so the client gets 400 instead of a database overflow (500).
 */
export function assertWithinBalanceCapacity(balance: string, amount: string): void {
  if (toUnits(balance) + toUnits(amount) > MAX_STORABLE_UNITS) {
    throw new InvalidAmountError(
      `amount would push the balance above the maximum of ${fromUnits(MAX_STORABLE_UNITS)}`,
    );
  }
}
