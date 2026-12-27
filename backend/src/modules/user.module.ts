import { Module } from '@nestjs/common';
import { RegisterUserUseCase } from '../application/use-cases/register-user.use-case';
import { UserController } from '../presentation/controllers/user.controller';
import { AuthModule } from './auth.module';

/** Composition root for POST /user. Reuses the hasher and token ports exported by AuthModule. */
@Module({
  imports: [AuthModule],
  controllers: [UserController],
  providers: [RegisterUserUseCase],
})
export class UserModule {}
