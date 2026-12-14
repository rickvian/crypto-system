import { Inject, Injectable } from '@nestjs/common';
import { Wallet } from '../../domain/entities/wallet.entity';
import { AuthenticatedUserNotFoundError } from '../../domain/errors/authenticated-user-not-found.error';
import { InvalidUserInputError } from '../../domain/errors/invalid-user-input.error';
import { RecipientNotFoundError } from '../../domain/errors/recipient-not-found.error';
import { SelfTransferError } from '../../domain/errors/self-transfer.error';
import { parseTransferAmount } from '../../domain/policies/amount.policy';
import { WALLET_REPOSITORY, WalletRepository } from '../../domain/repositories/wallet.repository';

export interface TransferCommand {
  senderId: string;
  toUsername: string;
  /** Raw JSON value; the amount policy decides whether it is acceptable. */
  amount: unknown;
}

/**
 * POST /transfer (FR-4, FR-5). Error order follows docs/TDD.md 7.2: invalid amount 400, unknown
 * recipient 404, self-transfer 400, insufficient balance 400.
 *
 * Both rows are locked with SELECT ... FOR UPDATE in ascending id order before the balance is
 * read, so concurrent transfers from one sender queue up and see each other's committed debits,
 * and A -> B racing B -> A lock in the same order (no deadlock). The Wallet entity enforces the
 * balance rules (debit before credit keeps the error order); this use case only orchestrates.
 */
@Injectable()
export class TransferUseCase {
  constructor(@Inject(WALLET_REPOSITORY) private readonly wallets: WalletRepository) {}

  async execute(command: TransferCommand): Promise<void> {
    const amount = parseTransferAmount(command.amount);
    const toUsername = command.toUsername.trim();
    if (toUsername.length === 0) {
      throw new InvalidUserInputError('to_username should not be empty');
    }

    await this.wallets.runInTransaction(async (scope) => {
      const recipientId = await scope.findUserIdByUsername(toUsername);
      if (recipientId === null) {
        throw new RecipientNotFoundError(toUsername);
      }
      if (recipientId === command.senderId) {
        throw new SelfTransferError();
      }

      const locked = await scope.lockWallets([command.senderId, recipientId]);
      const senderRow = locked.find((wallet) => wallet.userId === command.senderId);
      const recipientRow = locked.find((wallet) => wallet.userId === recipientId);
      if (!senderRow) {
        throw new AuthenticatedUserNotFoundError();
      }
      if (!recipientRow) {
        // Deleted between the lookup and the lock.
        throw new RecipientNotFoundError(toUsername);
      }

      const sender = Wallet.restore(senderRow.userId, senderRow.balance);
      const recipient = Wallet.restore(recipientRow.userId, recipientRow.balance);
      sender.debit(amount);
      recipient.credit(amount);
      await scope.debit(sender.userId, amount);
      await scope.credit(recipient.userId, amount);
      await scope.recordTransfer(sender.userId, recipient.userId, amount);
    });
  }
}
