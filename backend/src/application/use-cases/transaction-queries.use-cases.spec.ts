import { TransactionType } from '../../domain/entities/transaction.entity';
import { InvalidUserInputError } from '../../domain/errors/invalid-user-input.error';
import { TransactionQueryRepository } from '../../domain/repositories/transaction-query.repository';
import { GetAdminAnalyticsSummaryUseCase } from './get-admin-analytics-summary.use-case';
import { GetTopTransactionsPerUserUseCase } from './get-top-transactions-per-user.use-case';
import { GetTopUsersUseCase } from './get-top-users.use-case';
import { ListAdminTransactionsUseCase } from './list-admin-transactions.use-case';

function createStubRepository(
  overrides: Partial<TransactionQueryRepository> = {},
): TransactionQueryRepository {
  return {
    findTopTransactionsForUser: jest.fn().mockResolvedValue([]),
    findTopUsers: jest.fn().mockResolvedValue([]),
    findAdminTransactions: jest.fn().mockResolvedValue({ data: [], total: 0 }),
    getAnalyticsSummary: jest.fn().mockResolvedValue({
      totals: { users: 0, transactions: 0, topupVolume: '0', transferVolume: '0' },
      dailyRows: [],
      typeBreakdown: [],
    }),
    ...overrides,
  };
}

describe('Phase 4 query use cases', () => {
  it('GetTopTransactionsPerUserUseCase maps credits positive and debits negative [happy path]', async () => {
    const repo = createStubRepository({
      findTopTransactionsForUser: jest.fn().mockResolvedValue([
        { username: 'bob', amount: '100.50000000', isDebit: false },
        { username: 'carol', amount: '80', isDebit: true },
      ]),
    });
    const useCase = new GetTopTransactionsPerUserUseCase(repo);

    await expect(useCase.execute('user-1')).resolves.toEqual([
      { username: 'bob', amount: 100.5 },
      { username: 'carol', amount: -80 },
    ]);
  });

  it('GetTopTransactionsPerUserUseCase returns empty list when user has no transfers [edge case]', async () => {
    const repo = createStubRepository();
    const useCase = new GetTopTransactionsPerUserUseCase(repo);

    await expect(useCase.execute('user-1')).resolves.toEqual([]);
  });

  it('GetTopUsersUseCase maps transacted_value including zero-transfer users [happy path]', async () => {
    const repo = createStubRepository({
      findTopUsers: jest.fn().mockResolvedValue([
        { username: 'alice', transactedValue: '250.75000000' },
        { username: 'user890', transactedValue: '0' },
      ]),
    });
    const useCase = new GetTopUsersUseCase(repo);

    await expect(useCase.execute()).resolves.toEqual([
      { username: 'alice', transacted_value: 250.75 },
      { username: 'user890', transacted_value: 0 },
    ]);
  });

  it('ListAdminTransactionsUseCase applies defaults, trims search, and computes pagination meta [happy path]', async () => {
    const findAdminTransactions = jest.fn().mockResolvedValue({
      data: [
        {
          id: 'tx-1',
          type: TransactionType.TRANSFER,
          amount: '25.50000000',
          fromUsername: 'alice',
          toUsername: 'bob',
          createdAt: new Date('2026-12-12T03:15:00.000Z'),
        },
      ],
      total: 21,
    });
    const repo = createStubRepository({ findAdminTransactions });
    const useCase = new ListAdminTransactionsUseCase(repo);

    const result = await useCase.execute({ search: '  ali  ' });

    expect(findAdminTransactions).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      search: 'ali',
      type: undefined,
      fromDate: undefined,
      toDate: undefined,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    });
    expect(result).toEqual({
      data: [
        {
          id: 'tx-1',
          type: TransactionType.TRANSFER,
          amount: 25.5,
          fromUsername: 'alice',
          toUsername: 'bob',
          createdAt: '2026-12-12T03:15:00.000Z',
        },
      ],
      meta: { page: 1, limit: 10, total: 21, totalPages: 3 },
    });
  });

  it('ListAdminTransactionsUseCase returns totalPages 0 and ignores blank search [edge case]', async () => {
    const findAdminTransactions = jest.fn().mockResolvedValue({ data: [], total: 0 });
    const repo = createStubRepository({ findAdminTransactions });
    const useCase = new ListAdminTransactionsUseCase(repo);

    const result = await useCase.execute({ search: '   ', page: 2, limit: 5 });

    expect(findAdminTransactions).toHaveBeenCalledWith(
      expect.objectContaining({ page: 2, limit: 5, search: undefined }),
    );
    expect(result.meta).toEqual({ page: 2, limit: 5, total: 0, totalPages: 0 });
  });

  it('ListAdminTransactionsUseCase rejects invalid date bounds before querying [unhappy path]', async () => {
    const findAdminTransactions = jest.fn();
    const repo = createStubRepository({ findAdminTransactions });
    const useCase = new ListAdminTransactionsUseCase(repo);

    await expect(useCase.execute({ fromDate: '2026-12-20', toDate: '2026-12-10' })).rejects.toThrow(
      InvalidUserInputError,
    );
    expect(findAdminTransactions).not.toHaveBeenCalled();
  });

  it('GetAdminAnalyticsSummaryUseCase returns zero-filled dailyVolume and normalized typeBreakdown [happy path]', async () => {
    const repo = createStubRepository({
      getAnalyticsSummary: jest.fn().mockResolvedValue({
        totals: { users: 4, transactions: 5, topupVolume: '1000', transferVolume: '250.5' },
        dailyRows: [{ date: '2026-12-12', topupVolume: '1000', transferVolume: '250.5', count: 5 }],
        typeBreakdown: [
          { type: TransactionType.TOPUP, count: 2, volume: '1000' },
          { type: TransactionType.TRANSFER, count: 3, volume: '250.5' },
        ],
      }),
    });
    const useCase = new GetAdminAnalyticsSummaryUseCase(repo);

    const result = await useCase.execute(2, new Date('2026-12-12T10:00:00.000Z'));

    expect(result).toEqual({
      totals: { users: 4, transactions: 5, topupVolume: 1000, transferVolume: 250.5 },
      dailyVolume: [
        { date: '2026-12-11', topupVolume: 0, transferVolume: 0, count: 0 },
        { date: '2026-12-12', topupVolume: 1000, transferVolume: 250.5, count: 5 },
      ],
      typeBreakdown: [
        { type: TransactionType.TOPUP, count: 2, volume: 1000 },
        { type: TransactionType.TRANSFER, count: 3, volume: 250.5 },
      ],
    });
  });
});
