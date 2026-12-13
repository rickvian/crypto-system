import {
  decimalPlaces,
  fromUnits,
  MAX_STORABLE_UNITS,
  numberToDecimal,
  parseDecimal,
  toJsonNumber,
  toUnits,
} from './money';

describe('money helpers', () => {
  it('converts decimal strings to exact 10^-8 units and back [happy path]', () => {
    expect(toUnits('100')).toBe(10_000_000_000n);
    expect(toUnits('0.00000001')).toBe(1n);
    expect(toUnits('9999999.99999999')).toBe(999_999_999_999_999n);
    expect(toUnits('100.50000000')).toBe(10_050_000_000n);
    expect(fromUnits(10_050_000_000n)).toBe('100.5');
    expect(fromUnits(1n)).toBe('0.00000001');
    expect(fromUnits(0n)).toBe('0');
    expect(fromUnits(-250_000_000n)).toBe('-2.5');
  });

  it('adds 0.1 and 0.2 exactly where floats drift [edge case]', () => {
    expect(0.1 + 0.2).not.toBe(0.3);
    expect(fromUnits(toUnits(numberToDecimal(0.1)) + toUnits(numberToDecimal(0.2)))).toBe('0.3');
  });

  it('expands exponent notation from numbers and database strings [edge case]', () => {
    expect(numberToDecimal(1e-8)).toBe('0.00000001');
    expect(numberToDecimal(1e-9)).toBe('0.000000001');
    expect(numberToDecimal(1e21)).toBe('1000000000000000000000');
    expect(numberToDecimal(1.5e-7)).toBe('0.00000015');
    expect(parseDecimal('1.5E+3')).toEqual({ negative: false, integer: '1500', fraction: '' });
    expect(toUnits('1e-8')).toBe(1n);
    expect(numberToDecimal(-0)).toBe('0');
  });

  it('counts significant decimal places, ignoring trailing zeros [happy path]', () => {
    expect(decimalPlaces('1.10000000')).toBe(1);
    expect(decimalPlaces('0.12345678')).toBe(8);
    expect(decimalPlaces('0.123456789')).toBe(9);
    expect(decimalPlaces('42')).toBe(0);
  });

  it('rejects non-decimal text, non-finite numbers, and more than 8 places in units [unhappy path]', () => {
    expect(() => parseDecimal('abc')).toThrow('Not a decimal literal');
    expect(() => parseDecimal('.')).toThrow('Not a decimal literal');
    expect(() => parseDecimal('')).toThrow('Not a decimal literal');
    expect(() => numberToDecimal(Number.NaN)).toThrow('Not a finite number');
    expect(() => numberToDecimal(Infinity)).toThrow('Not a finite number');
    expect(() => toUnits('0.000000001')).toThrow('More than 8 decimal places');
  });

  it('exposes the DECIMAL(24,8) maximum and converts to JSON numbers [edge case]', () => {
    expect(fromUnits(MAX_STORABLE_UNITS)).toBe('9999999999999999.99999999');
    expect(toJsonNumber('100.50000000')).toBe(100.5);
    expect(toJsonNumber('0')).toBe(0);
    expect(toJsonNumber('1e-8')).toBe(0.00000001);
  });
});
