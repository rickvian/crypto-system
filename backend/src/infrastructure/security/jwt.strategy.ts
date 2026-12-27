import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-jwt';
import { AuthenticatedUser } from '../../application/auth/authenticated-user';
import { EnvironmentVariables } from '../../config/env.validation';
import { USER_REPOSITORY, UserRepository } from '../../domain/repositories/user.repository';
import { JWT_ALGORITHM } from './jwt-options';
import { extractJwtFromRequest } from './jwt-extractor';

interface JwtPayload {
  sub?: unknown;
}

/**
 * passport-jwt strategy behind JwtAuthGuard. Verifies the HS256 signature and expiry, then loads
 * the user so a valid token for a deleted user returns 401 instead of reaching the handler.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: ConfigService<EnvironmentVariables, true>,
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
  ) {
    super({
      jwtFromRequest: extractJwtFromRequest,
      secretOrKey: config.get('JWT_SECRET', { infer: true }),
      algorithms: [JWT_ALGORITHM],
      ignoreExpiration: false,
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    if (typeof payload.sub !== 'string') {
      throw new UnauthorizedException('Unauthorized');
    }
    const user = await this.users.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException('Unauthorized');
    }
    return { id: user.id, username: user.username, role: user.role };
  }
}
