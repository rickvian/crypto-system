import { describe, expect, it } from 'vitest';
import { formatAmount } from './format-amount';

describe('formatAmount', () => {
  it('[happy path] adds thousands separators to large amounts', () => {
    expect(formatAmount(1234567.5)).toBe('1,234,567.5');
  });

  it('[edge case] keeps small crypto amounts with up to 8 decimal places', () => {
    expect(formatAmount(0.0005)).toBe('0.0005');
    expect(formatAmount(0.12345678)).toBe('0.12345678');
  });

  it('[edge case] formats zero as 0', () => {
    expect(formatAmount(0)).toBe('0');
  });
});
