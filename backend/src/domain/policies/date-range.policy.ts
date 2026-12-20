import { InvalidUserInputError } from '../errors/invalid-user-input.error';
import { UpperDateBound } from '../repositories/transaction-query.repository';

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATETIME_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;

export interface ParsedDateRange {
  fromDate?: Date;
  toDate?: UpperDateBound;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

function parseIsoTimestamp(raw: string, fieldName: string): Date {
  const match = ISO_DATETIME_PATTERN.exec(raw);
  if (!match) {
    throw new InvalidUserInputError(`${fieldName} must be a valid ISO 8601 date or timestamp`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  if (!isValidCalendarDate(year, month, day) || hour > 23 || minute > 59 || second > 59) {
    throw new InvalidUserInputError(`${fieldName} must be a valid ISO 8601 date or timestamp`);
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw new InvalidUserInputError(`${fieldName} must be a valid ISO 8601 date or timestamp`);
  }
  return parsed;
}

function parseDateOnly(
  raw: string,
  fieldName: string,
): { year: number; month: number; day: number } {
  const match = DATE_ONLY_PATTERN.exec(raw);
  if (!match) {
    throw new InvalidUserInputError(`${fieldName} must be a valid ISO 8601 date or timestamp`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isValidCalendarDate(year, month, day)) {
    throw new InvalidUserInputError(`${fieldName} must be a valid calendar date`);
  }
  return { year, month, day };
}

/**
 * Parses inclusive ISO 8601 fromDate / toDate query bounds for GET /admin/transactions.
 * A date-only toDate (YYYY-MM-DD) covers the entire UTC day via an exclusive next-day midnight
 * bound so PostgreSQL TIMESTAMPTZ(6) microsecond timestamps are never missed.
 */
export function parseDateRange(fromDateRaw?: string, toDateRaw?: string): ParsedDateRange {
  let fromDate: Date | undefined;
  let toDate: UpperDateBound | undefined;

  if (fromDateRaw !== undefined) {
    const trimmed = fromDateRaw.trim();
    if (DATE_ONLY_PATTERN.test(trimmed)) {
      const { year, month, day } = parseDateOnly(trimmed, 'fromDate');
      fromDate = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
    } else {
      fromDate = parseIsoTimestamp(trimmed, 'fromDate');
    }
  }

  if (toDateRaw !== undefined) {
    const trimmed = toDateRaw.trim();
    if (DATE_ONLY_PATTERN.test(trimmed)) {
      const { year, month, day } = parseDateOnly(trimmed, 'toDate');
      toDate = {
        value: new Date(Date.UTC(year, month - 1, day + 1, 0, 0, 0, 0)),
        inclusive: false,
      };
    } else {
      toDate = {
        value: parseIsoTimestamp(trimmed, 'toDate'),
        inclusive: true,
      };
    }
  }

  if (fromDate && toDate) {
    const isInverted = toDate.inclusive
      ? fromDate.getTime() > toDate.value.getTime()
      : fromDate.getTime() >= toDate.value.getTime();
    if (isInverted) {
      throw new InvalidUserInputError('fromDate must be on or before toDate');
    }
  }

  return { fromDate, toDate };
}
