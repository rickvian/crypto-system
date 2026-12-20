import { TransactionType } from '../entities/transaction.entity';
import { DailyVolumeRow, TypeBreakdownRow } from '../repositories/transaction-query.repository';
import { toJsonNumber } from '../value-objects/money';

export interface UtcDayWindow {
  /** Inclusive UTC start of the first day in the window. */
  windowStart: Date;
  /** Exclusive UTC start of the day after today. */
  windowEnd: Date;
  /** Exactly `days` YYYY-MM-DD strings, oldest first, ending today (UTC). */
  dates: string[];
}

export interface DailyVolumeEntry {
  date: string;
  topupVolume: number;
  transferVolume: number;
  count: number;
}

export interface TypeBreakdownEntry {
  type: TransactionType;
  count: number;
  volume: number;
}

const ALL_TRANSACTION_TYPES: readonly TransactionType[] = [
  TransactionType.TOPUP,
  TransactionType.TRANSFER,
];

function formatUtcDate(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Builds a UTC calendar-day window of `days` days ending on `now`'s UTC date (inclusive).
 * Pure domain helper with no framework imports.
 */
export function buildUtcDayWindow(days: number, now: Date = new Date()): UtcDayWindow {
  const todayYear = now.getUTCFullYear();
  const todayMonth = now.getUTCMonth();
  const todayDay = now.getUTCDate();

  const windowStart = new Date(Date.UTC(todayYear, todayMonth, todayDay - (days - 1), 0, 0, 0, 0));
  const windowEnd = new Date(Date.UTC(todayYear, todayMonth, todayDay + 1, 0, 0, 0, 0));

  const dates: string[] = [];
  for (let offset = 0; offset < days; offset += 1) {
    const dayDate = new Date(
      Date.UTC(todayYear, todayMonth, todayDay - (days - 1) + offset, 0, 0, 0, 0),
    );
    dates.push(formatUtcDate(dayDate));
  }

  return { windowStart, windowEnd, dates };
}

/**
 * Zero-fills sparse daily aggregate rows so every UTC day in `dates` appears oldest first.
 */
export function zeroFillDailyVolume(
  dates: readonly string[],
  rows: readonly DailyVolumeRow[],
): DailyVolumeEntry[] {
  const byDate = new Map<string, DailyVolumeRow>();
  for (const row of rows) {
    byDate.set(row.date, row);
  }

  return dates.map((date) => {
    const row = byDate.get(date);
    if (!row) {
      return { date, topupVolume: 0, transferVolume: 0, count: 0 };
    }
    return {
      date,
      topupVolume: toJsonNumber(row.topupVolume),
      transferVolume: toJsonNumber(row.transferVolume),
      count: row.count,
    };
  });
}

/**
 * Normalizes type breakdown rows so both TOPUP and TRANSFER always appear in deterministic order.
 */
export function normalizeTypeBreakdown(rows: readonly TypeBreakdownRow[]): TypeBreakdownEntry[] {
  const byType = new Map<TransactionType, TypeBreakdownRow>();
  for (const row of rows) {
    byType.set(row.type, row);
  }

  return ALL_TRANSACTION_TYPES.map((type) => {
    const row = byType.get(type);
    if (!row) {
      return { type, count: 0, volume: 0 };
    }
    return {
      type,
      count: row.count,
      volume: toJsonNumber(row.volume),
    };
  });
}
