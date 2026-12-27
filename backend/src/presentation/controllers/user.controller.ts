import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  RegisterUserResult,
  RegisterUserUseCase,
} from '../../application/use-cases/register-user.use-case';
import { RegisterUserDto } from '../dto/register-user.dto';

/** Stoplight POST /user: 201 { token }, 400 invalid input, 409 duplicate username. */
@Controller('user')
export class UserController {
  constructor(private readonly registerUser: RegisterUserUseCase) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  register(@Body() dto: RegisterUserDto): Promise<RegisterUserResult> {
    return this.registerUser.execute({ username: dto.username, password: dto.password });
  }
}
