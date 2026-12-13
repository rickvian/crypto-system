import { Inject, Injectable } from '@nestjs/common';
import { AuthenticatedUserNotFoundError } from '../../domain/errors/authenticated-user-not-found.error';
import { WALLET_REPOSITORY, WalletRepository } from '../../domain/repositories/wallet.repository';
import { toJsonNumber } from '../../domain/value-objects/money';

export interface BalanceView {
  balance: number;
}

/** GET /balance (FR-2): the caller's balance as a JSON number. */
@Injectable()
export class GetBalanceUseCase {
  constructor(@Inject(WALLET_REPOSITORY) private readonly wallets: WalletRepository) {}

  async execute(userId: string): Promise<BalanceView> {
    const balance = await this.wallets.getBalance(userId);
    if (balance === null) {
      // The JWT strategy loaded the user; the row can still vanish before this read.
      throw new AuthenticatedUserNotFoundError();
    }
    return { balance: toJsonNumber(balance) };
  }
}
