/**
 * Exact money helpers for DECIMAL(24,8) values (docs/TDD.md 7). Money travels through the domain as
 * decimal strings and is compared or added as bigint units of 10^-8, so no floating point arithmetic
 * ever touches a balance. Pure functions with no framework imports.
 */

/** Decimal places stored by DECIMAL(24,8). */
export const MONEY_SCALE = 8;

const UNITS_PER_WHOLE = 10n ** BigInt(MONEY_SCALE);

/** Largest DECIMAL(24,8) value (9999999999999999.99999999) expressed in units. */
export const MAX_STORABLE_UNITS = 10n ** 24n - 1n;

const DECIMAL_PATTERN = /^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i;

/** A decimal split into sign, integer digits, and fraction digits with no redundant zeros. */
export interface DecimalParts {
  negative: boolean;
  integer: string;
  fraction: string;
}

/**
 * Parses a plain or exponent-notation decimal string ("100", "0.5", "1e-8", "1.5E+3") into exact
 * parts. Throws a plain Error for anything that is not a decimal literal.
 */
export function parseDecimal(text: string): DecimalParts {
  const match = DECIMAL_PATTERN.exec(text.trim());
  if (!match || (match[2] === '' && (match[3] ?? '') === '')) {
    throw new Error(`Not a decimal literal: "${text}"`);
  }
  const [, sign, intDigits, fracDigits = '', exponentText = '0'] = match;
  const digits = intDigits + fracDigits;
  // Position of the decimal point inside digits after applying the exponent.
  const point = intDigits.length + Number(exponentText);
  let integer: string;
  let fraction: string;
  if (point <= 0) {
    integer = '0';
    fraction = '0'.repeat(-point) + digits;
  } else if (point >= digits.length) {
    integer = digits + '0'.repeat(point - digits.length);
    fraction = '';
  } else {
    integer = digits.slice(0, point);
    fraction = digits.slice(point);
  }
  integer = integer.replace(/^0+/, '') || '0';
  fraction = fraction.replace(/0+$/, '');
  const isZero = integer === '0' && fraction === '';
  return { negative: sign === '-' && !isZero, integer, fraction };
}

/** Canonical decimal string for parts, for example "100", "0.00000001", "-2.5". */
export function formatDecimal(parts: DecimalParts): string {
  const body = parts.fraction ? `${parts.integer}.${parts.fraction}` : parts.integer;
  return parts.negative ? `-${body}` : body;
}

/**
 * Exact decimal form of a JSON number. JavaScript prints the shortest string that round-trips to
 * the same double, which is the literal the client sent for any amount with up to 15 significant
 * digits (for example 0.1 stays "0.1", 9999999.99999999 stays "9999999.99999999").
 */
export function numberToDecimal(value: number): string {
  if (!Number.isFinite(value)) {
    throw new Error('Not a finite number');
  }
  return formatDecimal(parseDecimal(String(value)));
}

/** Number of significant decimal places (trailing zeros ignored). */
export function decimalPlaces(text: string): number {
  return parseDecimal(text).fraction.length;
}

/** Converts a decimal with at most 8 decimal places into exact units of 10^-8. */
export function toUnits(text: string): bigint {
  const parts = parseDecimal(text);
  if (parts.fraction.length > MONEY_SCALE) {
    throw new Error(`More than ${MONEY_SCALE} decimal places: "${text}"`);
  }
  const units =
    BigInt(parts.integer) * UNITS_PER_WHOLE + BigInt(parts.fraction.padEnd(MONEY_SCALE, '0'));
  return parts.negative ? -units : units;
}

/** Converts units of 10^-8 back into a canonical decimal string. */
export function fromUnits(units: bigint): string {
  const negative = units < 0n;
  const absolute = negative ? -units : units;
  const integer = (absolute / UNITS_PER_WHOLE).toString();
  const fraction = (absolute % UNITS_PER_WHOLE)
    .toString()
    .padStart(MONEY_SCALE, '0')
    .replace(/0+$/, '');
  return formatDecimal({ negative, integer, fraction });
}

/**
 * JSON number for a response body. Stoplight types money as number; values up to 15 significant
 * digits convert exactly (the precision limit is an accepted risk in docs/TDD.md 7.8).
 */
export function toJsonNumber(text: string): number {
  return Number(formatDecimal(parseDecimal(text)));
}
