import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ServicesProvider } from '../context/services-context';
import { OverviewPage } from './OverviewPage';
import { createFakeServices, SAMPLE_SUMMARY, SAMPLE_TOP_USERS } from '../test/fakes';
import { formatAmount } from '../utils/format-amount';

describe('OverviewPage', () => {
  it('[happy path] renders KPI cards, charts, and reloads when switching day window', async () => {
    const user = userEvent.setup();
    const bundle = createFakeServices();

    render(
      <ServicesProvider value={bundle.services}>
        <OverviewPage />
      </ServicesProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Total Users')).toBeInTheDocument();
    });

    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('Total Transactions')).toBeInTheDocument();
    expect(screen.getByText('Total Volume')).toBeInTheDocument();
    expect(screen.getByLabelText('Daily volume chart')).toBeInTheDocument();
    expect(screen.getByLabelText('Type breakdown chart')).toBeInTheDocument();
    expect(screen.getByLabelText('Top users chart')).toBeInTheDocument();

    expect(bundle.services.adminApi.getAnalyticsSummary).toHaveBeenCalledWith(
      { days: 30 },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(bundle.services.adminApi.getTopUsers).toHaveBeenCalledTimes(1);

    await user.click(screen.getByText('7 Days'));

    await waitFor(() => {
      expect(bundle.services.adminApi.getAnalyticsSummary).toHaveBeenCalledWith(
        { days: 7 },
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      );
    });
  });

  it('[edge case] renders empty states cleanly when the ledger has no activity', async () => {
    const bundle = createFakeServices({
      adminApi: {
        getAnalyticsSummary: vi.fn(async () => ({
          totals: { users: 0, transactions: 0, topupVolume: 0, transferVolume: 0 },
          dailyVolume: [],
          typeBreakdown: [
            { type: 'TOPUP' as const, count: 0, volume: 0 },
            { type: 'TRANSFER' as const, count: 0, volume: 0 },
          ],
        })),
        getTopUsers: vi.fn(async () => []),
      },
    });

    render(
      <ServicesProvider value={bundle.services}>
        <OverviewPage />
      </ServicesProvider>,
    );

    expect(await screen.findByText('No daily volume data available.')).toBeInTheDocument();
    expect(screen.getByText('No transactions recorded yet.')).toBeInTheDocument();
    expect(screen.getByText('No users available yet.')).toBeInTheDocument();
  });

  it('[unhappy path] shows error alert and recovers when clicking Retry', async () => {
    const user = userEvent.setup();
    const getAnalyticsSummary = vi
      .fn()
      .mockRejectedValueOnce(new Error('Analytics service unavailable'))
      .mockResolvedValueOnce(SAMPLE_SUMMARY);
    const getTopUsers = vi.fn().mockResolvedValue(SAMPLE_TOP_USERS);

    const bundle = createFakeServices({
      adminApi: { getAnalyticsSummary, getTopUsers },
    });

    render(
      <ServicesProvider value={bundle.services}>
        <OverviewPage />
      </ServicesProvider>,
    );

    expect(await screen.findByText('Could not load analytics')).toBeInTheDocument();
    expect(screen.getByText('Analytics service unavailable')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /retry/i }));

    await waitFor(() => {
      expect(screen.getByText('Total Users')).toBeInTheDocument();
    });
    expect(getAnalyticsSummary).toHaveBeenCalledTimes(2);
  });
});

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
