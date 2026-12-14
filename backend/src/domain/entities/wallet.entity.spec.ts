import { InsufficientBalanceError } from '../errors/insufficient-balance.error';
import { InvalidAmountError } from '../errors/invalid-amount.error';
import { fromUnits, MAX_STORABLE_UNITS } from '../value-objects/money';
import { Wallet } from './wallet.entity';

describe('Wallet entity', () => {
  it('restores a stored balance and applies credits and debits exactly [happy path]', () => {
    const wallet = Wallet.restore('user-1', '100.50000000');
    expect(wallet.userId).toBe('user-1');
    expect(wallet.balance).toBe('100.5');

    wallet.credit('49.5');
    expect(wallet.balance).toBe('150');

    wallet.debit('0.00000001');
    expect(wallet.balance).toBe('149.99999999');
  });

  it('refuses a debit larger than the balance and keeps the balance unchanged [unhappy path]', () => {
    const wallet = Wallet.restore('user-1', '10');
    expect(() => wallet.debit('10.00000001')).toThrow(InsufficientBalanceError);
    expect(wallet.balance).toBe('10');

    const empty = Wallet.restore('user-2', '0');
    expect(() => empty.debit('0.00000001')).toThrow(InsufficientBalanceError);
    expect(empty.balance).toBe('0');
  });

  it('rejects zero, negative, non-decimal, and more than 8 decimal amounts [unhappy path]', () => {
    const wallet = Wallet.restore('user-1', '10');
    for (const amount of ['0', '-1', '-0.00000001', 'abc', '', '0.000000001']) {
      expect(() => wallet.credit(amount)).toThrow(InvalidAmountError);
      expect(() => wallet.debit(amount)).toThrow(InvalidAmountError);
    }
    expect(wallet.balance).toBe('10');
  });

  it('rejects a credit that would exceed the DECIMAL(24,8) maximum [unhappy path]', () => {
    const wallet = Wallet.restore('user-1', fromUnits(MAX_STORABLE_UNITS));
    expect(() => wallet.credit('0.00000001')).toThrow(InvalidAmountError);
    expect(wallet.balance).toBe('9999999999999999.99999999');
  });

  it('refuses to restore a negative or oversized stored balance [unhappy path]', () => {
    expect(() => Wallet.restore('user-1', '-0.00000001')).toThrow('Stored balance out of range');
    expect(() => Wallet.restore('user-1', fromUnits(MAX_STORABLE_UNITS + 1n))).toThrow(
      'Stored balance out of range',
    );
  });

  it('debits down to exactly 0 and credits up to exactly the maximum [edge case]', () => {
    const wallet = Wallet.restore('user-1', '0.3');
    wallet.debit('0.1');
    wallet.debit('0.2');
    expect(wallet.balance).toBe('0');

    const nearlyFull = Wallet.restore('user-2', fromUnits(MAX_STORABLE_UNITS - 1n));
    nearlyFull.credit('0.00000001');
    expect(nearlyFull.balance).toBe(fromUnits(MAX_STORABLE_UNITS));
  });

  it('accepts exponent notation amounts from stored decimals [edge case]', () => {
    const wallet = Wallet.restore('user-1', '1E+2');
    wallet.debit('1e-8');
    expect(wallet.balance).toBe('99.99999999');
  });
});
