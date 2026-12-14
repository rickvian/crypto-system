import { InsufficientBalanceError } from '../errors/insufficient-balance.error';
import { InvalidAmountError } from '../errors/invalid-amount.error';
import {
  assertSufficientBalance,
  assertWithinBalanceCapacity,
  parseTopupAmount,
  parseTransferAmount,
} from './amount.policy';

describe('amount policy', () => {
  describe('parseTopupAmount', () => {
    it('returns the exact decimal for integer and 8-decimal amounts [happy path]', () => {
      expect(parseTopupAmount(1000)).toBe('1000');
      expect(parseTopupAmount(0.12345678)).toBe('0.12345678');
      expect(parseTopupAmount(100.5)).toBe('100.5');
    });

    it('accepts the boundaries 0.00000001 and 9999999.99999999 [edge case]', () => {
      expect(parseTopupAmount(0.00000001)).toBe('0.00000001');
      expect(parseTopupAmount(9999999.99999999)).toBe('9999999.99999999');
    });

    it.each([
      ['0', 0, 'amount must be greater than 0'],
      ['-0', -0, 'amount must be greater than 0'],
      ['a negative amount', -1, 'amount must be greater than 0'],
      ['10000000', 10_000_000, 'amount must be less than 10000000'],
      ['10000001', 10_000_001, 'amount must be less than 10000000'],
      ['9 decimal places', 1.123456789, 'amount must have at most 8 decimal places'],
      ['1e-9', 1e-9, 'amount must have at most 8 decimal places'],
      ['NaN', Number.NaN, 'amount must be a finite number'],
      ['Infinity', Infinity, 'amount must be a finite number'],
      ['a numeric string', '100', 'amount must be a finite number'],
      ['a boolean', true, 'amount must be a finite number'],
      ['null', null, 'amount must be a finite number'],
      ['undefined', undefined, 'amount must be a finite number'],
    ])('rejects %s [unhappy path]', (_label, value, message) => {
      expect(() => parseTopupAmount(value)).toThrow(new InvalidAmountError(message));
    });
  });

  describe('parseTransferAmount', () => {
    it('accepts positive amounts above the topup limit [happy path]', () => {
      expect(parseTransferAmount(25)).toBe('25');
      expect(parseTransferAmount(12_000_000)).toBe('12000000');
      expect(parseTransferAmount(0.00000001)).toBe('0.00000001');
    });

    it.each([
      ['0', 0],
      ['a negative amount', -5],
      ['9 decimal places', 0.000000001],
      ['a string', '5'],
      ['Infinity', -Infinity],
    ])('rejects %s with InvalidAmountError [unhappy path]', (_label, value) => {
      expect(() => parseTransferAmount(value)).toThrow(InvalidAmountError);
    });
  });

  describe('assertSufficientBalance', () => {
    it('allows an amount equal to the balance (exact drain to 0) [edge case]', () => {
      expect(() => assertSufficientBalance('0.3', '0.3')).not.toThrow();
      expect(() => assertSufficientBalance('100.00000000', '99.99999999')).not.toThrow();
    });

    it('rejects an amount one unit above the balance [unhappy path]', () => {
      expect(() => assertSufficientBalance('0.3', '0.30000001')).toThrow(InsufficientBalanceError);
      expect(() => assertSufficientBalance('0', '0.00000001')).toThrow(InsufficientBalanceError);
    });
  });

  describe('assertWithinBalanceCapacity', () => {
    it('allows a credit up to the DECIMAL(24,8) maximum [edge case]', () => {
      expect(() => assertWithinBalanceCapacity('9999999999999990', '9.99999999')).not.toThrow();
    });

    it('rejects a credit that would overflow DECIMAL(24,8) [unhappy path]', () => {
      expect(() => assertWithinBalanceCapacity('9999999999999999.99999999', '0.00000001')).toThrow(
        InvalidAmountError,
      );
    });
  });
});
