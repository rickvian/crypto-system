/** Formats a crypto amount with thousands separators and up to 8 decimal places (DECIMAL(24,8)). */
export function formatAmount(value: number): string {
  return value.toLocaleString('en-US', { maximumFractionDigits: 8 });
}
