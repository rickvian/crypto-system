import { IsNumberOptions } from 'class-validator';

/** class-transformer helper: trims strings and leaves other types for the type validators. */
export const trimString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/**
 * Shared @IsNumber options for money fields: a real JSON number (strings, booleans, and null fail
 * because implicit conversion is off), never NaN or Infinity. Decimal places are checked by
 * @MaxDecimalPlaces, which handles exponent notation such as 1e-8.
 */
export const AMOUNT_NUMBER_OPTIONS: IsNumberOptions = {
  allowNaN: false,
  allowInfinity: false,
};
