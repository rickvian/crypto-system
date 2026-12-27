import { TransactionType } from '../entities/transaction.entity';
import { buildUtcDayWindow, normalizeTypeBreakdown, zeroFillDailyVolume } from './analytics.policy';

describe('analytics.policy', () => {
  it('builds a UTC day window ending today oldest first [happy path]', () => {
    const now = new Date('2026-12-12T15:45:00.000Z');
    const window = buildUtcDayWindow(3, now);
    expect(window.dates).toEqual(['2026-12-10', '2026-12-11', '2026-12-12']);
    expect(window.windowStart.toISOString()).toBe('2026-12-10T00:00:00.000Z');
    expect(window.windowEnd.toISOString()).toBe('2026-12-13T00:00:00.000Z');
  });

  it('handles a 1-day window and month rollover cleanly [edge case]', () => {
    const now = new Date('2026-03-01T00:00:01.000Z');
    expect(buildUtcDayWindow(1, now).dates).toEqual(['2026-03-01']);
    expect(buildUtcDayWindow(3, now).dates).toEqual(['2026-02-27', '2026-02-28', '2026-03-01']);
  });

  it('zero-fills empty days while preserving exact decimal conversions [happy path]', () => {
    const filled = zeroFillDailyVolume(
      ['2026-12-10', '2026-12-11', '2026-12-12'],
      [{ date: '2026-12-11', topupVolume: '1000.50000000', transferVolume: '300', count: 4 }],
    );
    expect(filled).toEqual([
      { date: '2026-12-10', topupVolume: 0, transferVolume: 0, count: 0 },
      { date: '2026-12-11', topupVolume: 1000.5, transferVolume: 300, count: 4 },
      { date: '2026-12-12', topupVolume: 0, transferVolume: 0, count: 0 },
    ]);
  });

  it('zero-fills all days when there are no transactions [edge case]', () => {
    const filled = zeroFillDailyVolume(['2026-12-11', '2026-12-12'], []);
    expect(filled).toEqual([
      { date: '2026-12-11', topupVolume: 0, transferVolume: 0, count: 0 },
      { date: '2026-12-12', topupVolume: 0, transferVolume: 0, count: 0 },
    ]);
  });

  it('normalizes typeBreakdown to always include TOPUP and TRANSFER [edge case]', () => {
    expect(normalizeTypeBreakdown([])).toEqual([
      { type: TransactionType.TOPUP, count: 0, volume: 0 },
      { type: TransactionType.TRANSFER, count: 0, volume: 0 },
    ]);
    expect(
      normalizeTypeBreakdown([
        { type: TransactionType.TRANSFER, count: 3, volume: '125.25000000' },
      ]),
    ).toEqual([
      { type: TransactionType.TOPUP, count: 0, volume: 0 },
      { type: TransactionType.TRANSFER, count: 3, volume: 125.25 },
    ]);
  });
});
