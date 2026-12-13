import { IsNumberOptions } from 'class-validator';

/**
 * Shared @IsNumber options for money fields: a real JSON number (strings, booleans, and null fail
 * because implicit conversion is off), never NaN or Infinity. Decimal places are checked by
 * @MaxDecimalPlaces, which handles exponent notation such as 1e-8.
 */
export const AMOUNT_NUMBER_OPTIONS: IsNumberOptions = {
  allowNaN: false,
  allowInfinity: false,
};
