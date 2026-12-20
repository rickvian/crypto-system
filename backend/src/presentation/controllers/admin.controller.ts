import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  AnalyticsSummaryView,
  GetAdminAnalyticsSummaryUseCase,
} from '../../application/use-cases/get-admin-analytics-summary.use-case';
import {
  ListAdminTransactionsUseCase,
  PaginatedAdminTransactionsView,
} from '../../application/use-cases/list-admin-transactions.use-case';
import { Role } from '../../domain/entities/user.entity';
import { Roles } from '../decorators/roles.decorator';
import { AdminAnalyticsSummaryQueryDto } from '../dto/admin-analytics-summary-query.dto';
import { ListAdminTransactionsQueryDto } from '../dto/list-admin-transactions-query.dto';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RolesGuard } from '../guards/roles.guard';

/** Admin dashboard query endpoints. Require a valid JWT with role ADMIN (401 / 403 otherwise). */
@ApiTags('Extensions')
@ApiBearerAuth()
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminController {
  constructor(
    private readonly listAdminTransactions: ListAdminTransactionsUseCase,
    private readonly getAdminAnalyticsSummary: GetAdminAnalyticsSummaryUseCase,
  ) {}

  /** GET /admin/transactions: 200 { data, meta }, 400, 401, 403. */
  @Get('transactions')
  @ApiOperation({
    summary: '[Extension] List all transactions (paginated, searchable, filterable)',
  })
  @ApiResponse({ status: 200, description: 'Paginated transactions' })
  @ApiResponse({ status: 400, description: 'Invalid query parameter' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Authenticated user is not an admin' })
  transactions(
    @Query() query: ListAdminTransactionsQueryDto,
  ): Promise<PaginatedAdminTransactionsView> {
    return this.listAdminTransactions.execute(query);
  }

  /** GET /admin/analytics/summary: 200 { totals, dailyVolume, typeBreakdown }, 400, 401, 403. */
  @Get('analytics/summary')
  @ApiOperation({ summary: '[Extension] Chart aggregates for the admin dashboard' })
  @ApiResponse({ status: 200, description: 'Analytics summary' })
  @ApiResponse({ status: 400, description: 'Invalid days parameter' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Authenticated user is not an admin' })
  analyticsSummary(@Query() query: AdminAnalyticsSummaryQueryDto): Promise<AnalyticsSummaryView> {
    return this.getAdminAnalyticsSummary.execute(query.days);
  }
}
