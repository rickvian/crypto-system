import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { AuthenticatedUser } from '../../application/auth/authenticated-user';
import { BalanceView, GetBalanceUseCase } from '../../application/use-cases/get-balance.use-case';
import { TopupUseCase } from '../../application/use-cases/topup.use-case';
import { TransferUseCase } from '../../application/use-cases/transfer.use-case';
import { CurrentUser } from '../decorators/current-user.decorator';
import { TopupDto } from '../dto/topup.dto';
import { TransferDto } from '../dto/transfer.dto';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';

/** Stoplight wallet endpoints. Every route needs a valid token (401 otherwise). */
@Controller()
@UseGuards(JwtAuthGuard)
export class WalletController {
  constructor(
    private readonly getBalance: GetBalanceUseCase,
    private readonly topupWallet: TopupUseCase,
    private readonly transferFunds: TransferUseCase,
  ) {}

  /** GET /balance: 200 { balance }, 401. */
  @Get('balance')
  balance(@CurrentUser() user: AuthenticatedUser): Promise<BalanceView> {
    return this.getBalance.execute(user.id);
  }

  /** POST /topup: 204, 400 invalid amount, 401. */
  @Post('topup')
  @HttpCode(HttpStatus.NO_CONTENT)
  topup(@CurrentUser() user: AuthenticatedUser, @Body() dto: TopupDto): Promise<void> {
    return this.topupWallet.execute({ userId: user.id, amount: dto.amount });
  }

  /** POST /transfer: 204, 400 invalid body, self-transfer, or insufficient balance, 401, 404. */
  @Post('transfer')
  @HttpCode(HttpStatus.NO_CONTENT)
  transfer(@CurrentUser() user: AuthenticatedUser, @Body() dto: TransferDto): Promise<void> {
    return this.transferFunds.execute({
      senderId: user.id,
      toUsername: dto.to_username,
      amount: dto.amount,
    });
  }
}
