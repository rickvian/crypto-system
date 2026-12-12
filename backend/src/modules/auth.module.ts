import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { PASSWORD_HASHER } from '../application/ports/password-hasher.port';
import { TOKEN_SERVICE } from '../application/ports/token-service.port';
import { GetCurrentUserUseCase } from '../application/use-cases/get-current-user.use-case';
import { LoginUseCase } from '../application/use-cases/login.use-case';
import { EnvironmentVariables } from '../config/env.validation';
import { BcryptPasswordHasher } from '../infrastructure/security/bcrypt-password-hasher';
import { buildJwtModuleOptions } from '../infrastructure/security/jwt-options';
import { JwtTokenService } from '../infrastructure/security/jwt-token.service';
import { JwtStrategy } from '../infrastructure/security/jwt.strategy';
import { AuthController } from '../presentation/controllers/auth.controller';

/**
 * Composition root for authentication: binds the PASSWORD_HASHER and TOKEN_SERVICE ports to
 * their adapters, registers the HS256 JWT strategy, and exposes POST /auth/login and GET /auth/me.
 * USER_REPOSITORY comes from the global PrismaModule.
 */
@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvironmentVariables, true>) =>
        buildJwtModuleOptions(
          config.get('JWT_SECRET', { infer: true }),
          config.get('JWT_EXPIRES_IN', { infer: true }),
        ),
    }),
  ],
  controllers: [AuthController],
  providers: [
    { provide: PASSWORD_HASHER, useClass: BcryptPasswordHasher },
    { provide: TOKEN_SERVICE, useClass: JwtTokenService },
    JwtStrategy,
    LoginUseCase,
    GetCurrentUserUseCase,
  ],
  exports: [PASSWORD_HASHER, TOKEN_SERVICE],
})
export class AuthModule {}
