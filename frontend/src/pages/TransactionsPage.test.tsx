import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ServicesProvider } from '../context/services-context';
import { TransactionsPage } from './TransactionsPage';
import { createFakeServices, SAMPLE_TRANSACTIONS } from '../test/fakes';
import { AdminTransactionsResponse } from '../types/api';

describe('TransactionsPage', () => {
  it('[happy path] renders paginated rows with stable id keys and topup sender dash', async () => {
    const bundle = createFakeServices();

    const { container } = render(
      <ServicesProvider value={bundle.services}>
        <TransactionsPage />
      </ServicesProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('250.5')).toBeInTheDocument();
    });

    expect(container.querySelector('tr[data-row-key="tx-1001"]')).toBeInTheDocument();
    expect(container.querySelector('tr[data-row-key="tx-1002"]')).toBeInTheDocument();
    expect(screen.getByText('-')).toBeInTheDocument();
    expect(screen.getByText('25 transactions')).toBeInTheDocument();
  });

  it('[happy path] passes search, date filters, sort, and page parameters to adminApi', async () => {
    const user = userEvent.setup();
    const listTransactions = vi.fn(async () => SAMPLE_TRANSACTIONS);
    const bundle = createFakeServices({ adminApi: { listTransactions } });

    render(
      <ServicesProvider value={bundle.services}>
        <TransactionsPage />
      </ServicesProvider>,
    );

    await waitFor(() => {
      expect(listTransactions).toHaveBeenCalledTimes(1);
    });

    // Change page to 2
    await user.click(screen.getByTitle('2'));
    await waitFor(() => {
      expect(listTransactions).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2, limit: 10 }),
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      );
    });

    // Enter search term -> resets page to 1 after debounce
    const searchInput = screen.getByLabelText('Search by username');
    await user.type(searchInput, 'alice');

    await waitFor(() => {
      expect(listTransactions).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 1, search: 'alice' }),
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      );
    });

    // Change From Date -> passes fromDate and keeps page 1
    const fromDateInput = screen.getByLabelText('From date');
    fireEvent.change(fromDateInput, { target: { value: '2026-12-01' } });

    await waitFor(() => {
      expect(listTransactions).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 1, search: 'alice', fromDate: '2026-12-01' }),
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      );
    });

    // Click Amount column header to sort
    await user.click(screen.getAllByText('Amount')[0]);
    await waitFor(() => {
      expect(listTransactions).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 1, sortBy: 'amount' }),
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      );
    });
  });

  it('[edge case] aborts the previous request and ignores stale responses on rapid filter changes', async () => {
    const signals: AbortSignal[] = [];
    let resolveFirst!: (value: AdminTransactionsResponse) => void;
    let resolveSecond!: (value: AdminTransactionsResponse) => void;

    const listTransactions = vi
      .fn()
      .mockImplementationOnce((_query, options?: { signal?: AbortSignal }) => {
        if (options?.signal) signals.push(options.signal);
        return new Promise<AdminTransactionsResponse>((resolve) => {
          resolveFirst = resolve;
        });
      })
      .mockImplementationOnce((_query, options?: { signal?: AbortSignal }) => {
        if (options?.signal) signals.push(options.signal);
        return new Promise<AdminTransactionsResponse>((resolve) => {
          resolveSecond = resolve;
        });
      });

    const bundle = createFakeServices({ adminApi: { listTransactions } });

    render(
      <ServicesProvider value={bundle.services}>
        <TransactionsPage />
      </ServicesProvider>,
    );

    await waitFor(() => {
      expect(listTransactions).toHaveBeenCalledTimes(1);
    });
    expect(signals[0]?.aborted).toBe(false);

    // Trigger a second request before the first resolves
    fireEvent.change(screen.getByLabelText('From date'), { target: { value: '2026-12-10' } });

    await waitFor(() => {
      expect(listTransactions).toHaveBeenCalledTimes(2);
    });
    expect(signals[0]?.aborted).toBe(true);
    expect(signals[1]?.aborted).toBe(false);

    // Resolve the newer second request first
    resolveSecond({
      data: [
        {
          id: 'tx-fresh',
          type: 'TOPUP',
          amount: 999,
          fromUsername: null,
          toUsername: 'charlie',
          createdAt: '2026-12-19T12:00:00.000Z',
        },
      ],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    expect(await screen.findByText('charlie')).toBeInTheDocument();

    // Now resolve the stale first request; UI must keep fresh data
    resolveFirst({
      data: [
        {
          id: 'tx-stale',
          type: 'TRANSFER',
          amount: 111,
          fromUsername: 'staleUser',
          toUsername: 'otherUser',
          createdAt: '2026-12-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    await waitFor(() => {
      expect(screen.getByText('charlie')).toBeInTheDocument();
      expect(screen.queryByText('staleUser')).not.toBeInTheDocument();
    });
  });

  it('[edge case] renders empty state when no transactions match filters', async () => {
    const bundle = createFakeServices({
      adminApi: {
        listTransactions: vi.fn(async () => ({
          data: [],
          meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
        })),
      },
    });

    render(
      <ServicesProvider value={bundle.services}>
        <TransactionsPage />
      </ServicesProvider>,
    );

    expect(
      await screen.findByText('No transactions match the current filters.'),
    ).toBeInTheDocument();
  });

  it('[unhappy path] shows API error alert and reloads when clicking Retry', async () => {
    const user = userEvent.setup();
    const listTransactions = vi
      .fn()
      .mockRejectedValueOnce(new Error('Database timeout'))
      .mockResolvedValueOnce(SAMPLE_TRANSACTIONS);

    const bundle = createFakeServices({ adminApi: { listTransactions } });

    render(
      <ServicesProvider value={bundle.services}>
        <TransactionsPage />
      </ServicesProvider>,
    );

    expect(await screen.findByText('Could not load transactions')).toBeInTheDocument();
    expect(screen.getByText('Database timeout')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /retry/i }));

    await waitFor(() => {
      expect(screen.getByText('250.5')).toBeInTheDocument();
    });
    expect(listTransactions).toHaveBeenCalledTimes(2);
  });

  it('[edge case] resets to createdAt desc when a third click clears the column sort', async () => {
    const user = userEvent.setup();
    const listTransactions = vi.fn(async () => SAMPLE_TRANSACTIONS);
    const bundle = createFakeServices({ adminApi: { listTransactions } });

    const { container } = render(
      <ServicesProvider value={bundle.services}>
        <TransactionsPage />
      </ServicesProvider>,
    );

    await waitFor(() => {
      expect(listTransactions).toHaveBeenCalledTimes(1);
    });

    const amountHeader = () =>
      within(container.querySelector('thead') as HTMLElement).getByText('Amount');

    // First click sorts by amount ascending.
    await user.click(amountHeader());
    await waitFor(() => {
      expect(listTransactions).toHaveBeenLastCalledWith(
        expect.objectContaining({ sortBy: 'amount', sortOrder: 'asc' }),
        expect.anything(),
      );
    });

    // Second click switches to descending.
    await user.click(amountHeader());
    await waitFor(() => {
      expect(listTransactions).toHaveBeenLastCalledWith(
        expect.objectContaining({ sortBy: 'amount', sortOrder: 'desc' }),
        expect.anything(),
      );
    });

    // Third click clears the column sort; the page falls back to createdAt desc.
    await user.click(amountHeader());
    await waitFor(() => {
      expect(listTransactions).toHaveBeenLastCalledWith(
        expect.objectContaining({ sortBy: 'createdAt', sortOrder: 'desc' }),
        expect.anything(),
      );
    });
    expect(screen.getByRole('heading', { name: /transactions/i })).toBeInTheDocument();
  }, 20000);
});
