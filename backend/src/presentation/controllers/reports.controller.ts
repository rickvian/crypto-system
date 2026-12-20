import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AuthenticatedUser } from '../../application/auth/authenticated-user';
import {
  GetTopTransactionsPerUserUseCase,
  TopTransactionView,
} from '../../application/use-cases/get-top-transactions-per-user.use-case';
import {
  GetTopUsersUseCase,
  TopUserView,
} from '../../application/use-cases/get-top-users.use-case';
import { CurrentUser } from '../decorators/current-user.decorator';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';

/** Stoplight read-only report endpoints. Both require a valid user token (401 otherwise). */
@ApiTags('Spec')
@ApiBearerAuth()
@Controller()
@UseGuards(JwtAuthGuard)
export class ReportsController {
  constructor(
    private readonly getTopTransactionsPerUser: GetTopTransactionsPerUserUseCase,
    private readonly getTopUsers: GetTopUsersUseCase,
  ) {}

  /** GET /top_transactions_per_user: 200 [{ username, amount }], 401. */
  @Get('top_transactions_per_user')
  @ApiOperation({ summary: 'Top transactions for user' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  topTransactionsPerUser(@CurrentUser() user: AuthenticatedUser): Promise<TopTransactionView[]> {
    return this.getTopTransactionsPerUser.execute(user.id);
  }

  /** GET /top_users: 200 [{ username, transacted_value }], 401. */
  @Get('top_users')
  @ApiOperation({ summary: 'List overall top transacting users by value' })
  @ApiResponse({ status: 200, description: 'Top users' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  topUsers(): Promise<TopUserView[]> {
    return this.getTopUsers.execute();
  }
}
