import { Module } from '@nestjs/common';
import { GetTopTransactionsPerUserUseCase } from '../application/use-cases/get-top-transactions-per-user.use-case';
import { GetTopUsersUseCase } from '../application/use-cases/get-top-users.use-case';
import { ReportsController } from '../presentation/controllers/reports.controller';
import { AuthModule } from './auth.module';

/** Composition root for GET /top_transactions_per_user and GET /top_users. */
@Module({
  imports: [AuthModule],
  controllers: [ReportsController],
  providers: [GetTopTransactionsPerUserUseCase, GetTopUsersUseCase],
})
export class ReportsModule {}
