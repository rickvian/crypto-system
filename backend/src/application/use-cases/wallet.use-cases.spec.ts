import { AuthenticatedUserNotFoundError } from '../../domain/errors/authenticated-user-not-found.error';
import { InsufficientBalanceError } from '../../domain/errors/insufficient-balance.error';
import { InvalidAmountError } from '../../domain/errors/invalid-amount.error';
import { InvalidUserInputError } from '../../domain/errors/invalid-user-input.error';
import { RecipientNotFoundError } from '../../domain/errors/recipient-not-found.error';
import { SelfTransferError } from '../../domain/errors/self-transfer.error';
import { InMemoryWalletRepository } from '../testing/in-memory-wallet.repository';
import { GetBalanceUseCase } from './get-balance.use-case';
import { TopupUseCase } from './topup.use-case';
import { TransferUseCase } from './transfer.use-case';

// Ids chosen so the recipient sorts before the sender, to prove locks follow id order.
const ALICE = 'b0000000-0000-4000-8000-000000000002';
const BOB = 'a0000000-0000-4000-8000-000000000001';

describe('wallet use cases (in-memory WalletRepository)', () => {
  let wallets: InMemoryWalletRepository;
  let getBalance: GetBalanceUseCase;
  let topup: TopupUseCase;
  let transfer: TransferUseCase;

  beforeEach(() => {
    wallets = new InMemoryWalletRepository();
    wallets.addUser(ALICE, 'alice', '100');
    wallets.addUser(BOB, 'bob');
    getBalance = new GetBalanceUseCase(wallets);
    topup = new TopupUseCase(wallets);
    transfer = new TransferUseCase(wallets);
  });

  describe('GetBalanceUseCase', () => {
    it('returns the balance as a JSON number [happy path]', async () => {
      await expect(getBalance.execute(ALICE)).resolves.toEqual({ balance: 100 });
      await expect(getBalance.execute(BOB)).resolves.toEqual({ balance: 0 });
    });

    it('throws AuthenticatedUserNotFoundError for a deleted user [unhappy path]', async () => {
      await expect(getBalance.execute('missing')).rejects.toThrow(AuthenticatedUserNotFoundError);
    });
  });

  describe('TopupUseCase', () => {
    it('credits the exact amount and records a TOPUP row [happy path]', async () => {
      await topup.execute({ userId: BOB, amount: 0.1 });
      await topup.execute({ userId: BOB, amount: 0.2 });
      expect(wallets.balanceOf(BOB)).toBe('0.3');
      expect(wallets.ledger).toEqual([
        { type: 'TOPUP', fromUserId: null, toUserId: BOB, amount: '0.1' },
        { type: 'TOPUP', fromUserId: null, toUserId: BOB, amount: '0.2' },
      ]);
    });

    it('rejects an invalid amount before touching the wallet [unhappy path]', async () => {
      await expect(topup.execute({ userId: BOB, amount: 10_000_000 })).rejects.toThrow(
        InvalidAmountError,
      );
      expect(wallets.lockCalls).toEqual([]);
      expect(wallets.ledger).toEqual([]);
    });

    it('throws AuthenticatedUserNotFoundError when the row disappeared [edge case]', async () => {
      wallets.removeUser(BOB);
      await expect(topup.execute({ userId: BOB, amount: 5 })).rejects.toThrow(
        AuthenticatedUserNotFoundError,
      );
      expect(wallets.ledger).toEqual([]);
    });

    it('rejects a topup that would overflow DECIMAL(24,8) and changes nothing [edge case]', async () => {
      wallets.addUser(BOB, 'bob', '9999999999999999');
      await expect(topup.execute({ userId: BOB, amount: 1 })).rejects.toThrow(InvalidAmountError);
      expect(wallets.balanceOf(BOB)).toBe('9999999999999999');
    });
  });

  describe('TransferUseCase', () => {
    it('debits the sender, credits the recipient, and records a TRANSFER row [happy path]', async () => {
      await transfer.execute({ senderId: ALICE, toUsername: 'bob', amount: 40.12345678 });
      expect(wallets.balanceOf(ALICE)).toBe('59.87654322');
      expect(wallets.balanceOf(BOB)).toBe('40.12345678');
      expect(wallets.ledger).toEqual([
        { type: 'TRANSFER', fromUserId: ALICE, toUserId: BOB, amount: '40.12345678' },
      ]);
    });

    it('locks both rows in ascending id order [edge case]', async () => {
      await transfer.execute({ senderId: ALICE, toUsername: 'bob', amount: 1 });
      expect(wallets.lockCalls).toEqual([[BOB, ALICE]]);
    });

    it('drains the balance to exactly 0 and trims to_username [edge case]', async () => {
      await transfer.execute({ senderId: ALICE, toUsername: '  bob ', amount: 100 });
      expect(wallets.balanceOf(ALICE)).toBe('0');
      expect(wallets.balanceOf(BOB)).toBe('100');
    });

    it('rejects an insufficient balance and rolls back [unhappy path]', async () => {
      await expect(
        transfer.execute({ senderId: ALICE, toUsername: 'bob', amount: 100.00000001 }),
      ).rejects.toThrow(InsufficientBalanceError);
      expect(wallets.balanceOf(ALICE)).toBe('100');
      expect(wallets.balanceOf(BOB)).toBe('0');
      expect(wallets.ledger).toEqual([]);
    });

    it('rejects an unknown recipient with RecipientNotFoundError [unhappy path]', async () => {
      await expect(
        transfer.execute({ senderId: ALICE, toUsername: 'ghost', amount: 1 }),
      ).rejects.toThrow(RecipientNotFoundError);
    });

    it('rejects a self-transfer before locking [unhappy path]', async () => {
      await expect(
        transfer.execute({ senderId: ALICE, toUsername: 'alice', amount: 1 }),
      ).rejects.toThrow(SelfTransferError);
      expect(wallets.lockCalls).toEqual([]);
    });

    it('checks the amount before the recipient (400 before 404) [edge case]', async () => {
      await expect(
        transfer.execute({ senderId: ALICE, toUsername: 'ghost', amount: 0 }),
      ).rejects.toThrow(InvalidAmountError);
    });

    it('checks the recipient before the balance (404 before 400) [edge case]', async () => {
      await expect(
        transfer.execute({ senderId: BOB, toUsername: 'ghost', amount: 1 }),
      ).rejects.toThrow(RecipientNotFoundError);
    });

    it('rejects a blank to_username [unhappy path]', async () => {
      await expect(
        transfer.execute({ senderId: ALICE, toUsername: '   ', amount: 1 }),
      ).rejects.toThrow(InvalidUserInputError);
    });

    it('throws AuthenticatedUserNotFoundError when the sender row disappeared [edge case]', async () => {
      wallets.removeUser(ALICE);
      wallets.addUser('c0000000-0000-4000-8000-000000000003', 'carol', '5');
      await expect(
        transfer.execute({ senderId: ALICE, toUsername: 'carol', amount: 1 }),
      ).rejects.toThrow(AuthenticatedUserNotFoundError);
    });
  });
});
