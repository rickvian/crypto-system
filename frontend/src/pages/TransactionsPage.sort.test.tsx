import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ServicesProvider } from '../context/services-context';
import { createFakeServices, SAMPLE_TRANSACTIONS } from '../test/fakes';
import { TransactionsPage } from './TransactionsPage';

describe('TransactionsPage sorting', () => {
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
  });
}, 20000);
