import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AccessTokenClaims, TokenService } from '../../application/ports/token-service.port';

/**
 * @nestjs/jwt adapter for the TOKEN_SERVICE port. Secret, HS256, and expiry are configured once
 * on JwtModule (see buildJwtModuleOptions), so every token is signed the same way.
 */
@Injectable()
export class JwtTokenService implements TokenService {
  constructor(private readonly jwt: JwtService) {}

  sign(claims: AccessTokenClaims): Promise<string> {
    return this.jwt.signAsync({ sub: claims.sub, username: claims.username, role: claims.role });
  }
}
