import { Inject, Injectable } from '@nestjs/common';
import { AuthenticatedUserNotFoundError } from '../../domain/errors/authenticated-user-not-found.error';
import { assertWithinBalanceCapacity, parseTopupAmount } from '../../domain/policies/amount.policy';
import { WALLET_REPOSITORY, WalletRepository } from '../../domain/repositories/wallet.repository';

export interface TopupCommand {
  userId: string;
  /** Raw JSON value; the amount policy decides whether it is acceptable. */
  amount: unknown;
}

/**
 * POST /topup (FR-3). Locks the caller's row, credits the amount, and writes a TOPUP ledger row
 * in one database transaction, so the balance and the ledger always agree.
 */
@Injectable()
export class TopupUseCase {
  constructor(@Inject(WALLET_REPOSITORY) private readonly wallets: WalletRepository) {}

  async execute(command: TopupCommand): Promise<void> {
    const amount = parseTopupAmount(command.amount);
    await this.wallets.runInTransaction(async (scope) => {
      const [wallet] = await scope.lockWallets([command.userId]);
      if (!wallet) {
        throw new AuthenticatedUserNotFoundError();
      }
      assertWithinBalanceCapacity(wallet.balance, amount);
      await scope.credit(wallet.userId, amount);
      await scope.recordTopup(wallet.userId, amount);
    });
  }
}
