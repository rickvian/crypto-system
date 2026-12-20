import { Transform } from 'class-transformer';

const STRICT_INT_PATTERN = /^-?\d+$/;

/**
 * Strictly parses a query string integer. Leaves undefined untouched so @IsOptional() works,
 * converts integer strings to numbers, and turns blanks, floats, or non-numeric strings into NaN
 * so @IsInt() rejects them with 400.
 */
export function ParseQueryInt(): PropertyDecorator {
  return Transform(({ value }: { value: unknown }) => {
    if (value === undefined) {
      return undefined;
    }
    if (typeof value === 'number') {
      return value;
    }
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (STRICT_INT_PATTERN.test(trimmed)) {
        return Number(trimmed);
      }
    }
    return Number.NaN;
  });
}
