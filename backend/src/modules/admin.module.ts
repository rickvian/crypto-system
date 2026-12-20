import { Module } from '@nestjs/common';
import { GetAdminAnalyticsSummaryUseCase } from '../application/use-cases/get-admin-analytics-summary.use-case';
import { ListAdminTransactionsUseCase } from '../application/use-cases/list-admin-transactions.use-case';
import { AdminController } from '../presentation/controllers/admin.controller';
import { RolesGuard } from '../presentation/guards/roles.guard';
import { AuthModule } from './auth.module';

/** Composition root for GET /admin/transactions and GET /admin/analytics/summary. */
@Module({
  imports: [AuthModule],
  controllers: [AdminController],
  providers: [RolesGuard, ListAdminTransactionsUseCase, GetAdminAnalyticsSummaryUseCase],
})
export class AdminModule {}
