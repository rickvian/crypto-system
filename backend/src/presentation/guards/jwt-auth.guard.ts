import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * Protects token endpoints with the passport-jwt strategy. Every authentication failure
 * (missing, malformed, tampered, expired, wrong algorithm, deleted user) becomes the standard
 * 401 body { statusCode, message, error }. Unexpected errors (for example a database outage
 * while loading the user) are rethrown so they surface as 500 instead of a misleading 401.
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  handleRequest<TUser>(err: unknown, user: TUser | false): TUser {
    if (err instanceof Error) {
      throw err;
    }
    if (err || !user) {
      throw new UnauthorizedException('Unauthorized');
    }
    return user;
  }
}
