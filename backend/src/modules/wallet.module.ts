import { Module } from '@nestjs/common';
import { GetBalanceUseCase } from '../application/use-cases/get-balance.use-case';
import { TopupUseCase } from '../application/use-cases/topup.use-case';
import { TransferUseCase } from '../application/use-cases/transfer.use-case';
import { WalletController } from '../presentation/controllers/wallet.controller';
import { AuthModule } from './auth.module';

/**
 * Composition root for GET /balance, POST /topup, and POST /transfer. WALLET_REPOSITORY comes
 * from the global PrismaModule; AuthModule registers the JWT strategy behind JwtAuthGuard.
 */
@Module({
  imports: [AuthModule],
  controllers: [WalletController],
  providers: [GetBalanceUseCase, TopupUseCase, TransferUseCase],
})
export class WalletModule {}
