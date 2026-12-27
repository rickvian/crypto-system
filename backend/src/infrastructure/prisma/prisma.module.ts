import { Global, Module } from '@nestjs/common';
import { DATABASE_HEALTH_PROBE } from '../../application/ports/database-health-probe.port';
import { TRANSACTION_QUERY_REPOSITORY } from '../../domain/repositories/transaction-query.repository';
import { USER_REPOSITORY } from '../../domain/repositories/user.repository';
import { WALLET_REPOSITORY } from '../../domain/repositories/wallet.repository';
import { PrismaService } from './prisma.service';
import { PrismaTransactionQueryRepository } from './repositories/prisma-transaction-query.repository';
import { PrismaUserRepository } from './repositories/prisma-user.repository';
import { PrismaWalletRepository } from './repositories/prisma-wallet.repository';

/**
 * Global persistence module: PrismaService plus the repository adapters, each bound to its
 * port token so feature modules depend only on domain and application interfaces.
 */
@Global()
@Module({
  providers: [
    PrismaService,
    {
      provide: DATABASE_HEALTH_PROBE,
      useExisting: PrismaService,
    },
    {
      provide: USER_REPOSITORY,
      useClass: PrismaUserRepository,
    },
    {
      provide: WALLET_REPOSITORY,
      useClass: PrismaWalletRepository,
    },
    {
      provide: TRANSACTION_QUERY_REPOSITORY,
      useClass: PrismaTransactionQueryRepository,
    },
  ],
  exports: [
    PrismaService,
    DATABASE_HEALTH_PROBE,
    USER_REPOSITORY,
    WALLET_REPOSITORY,
    TRANSACTION_QUERY_REPOSITORY,
  ],
})
export class PrismaModule {}
