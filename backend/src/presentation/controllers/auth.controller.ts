import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { AuthenticatedUser } from '../../application/auth/authenticated-user';
import { GetCurrentUserUseCase } from '../../application/use-cases/get-current-user.use-case';
import { LoginResult, LoginUseCase } from '../../application/use-cases/login.use-case';
import { UserProfile } from '../../application/use-cases/user-profile';
import { CurrentUser } from '../decorators/current-user.decorator';
import { LoginDto } from '../dto/login.dto';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';

/** [Extension] Password login and session restore for the admin dashboard. */
@Controller('auth')
export class AuthController {
  constructor(
    private readonly login: LoginUseCase,
    private readonly getCurrentUser: GetCurrentUserUseCase,
  ) {}

  /** 200 { token, user }, 400 invalid body, 401 invalid credentials. */
  @Post('login')
  @HttpCode(HttpStatus.OK)
  logIn(@Body() dto: LoginDto): Promise<LoginResult> {
    return this.login.execute({ username: dto.username, password: dto.password });
  }

  /** 200 { id, username, role }, 401 missing or invalid token. */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthenticatedUser): Promise<UserProfile> {
    return this.getCurrentUser.execute(user.id);
  }
}
