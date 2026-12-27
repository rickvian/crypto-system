import { Role } from '../../domain/entities/user.entity';

export const TOKEN_SERVICE = Symbol('TOKEN_SERVICE');

/** Claims carried by an access token besides iat and exp (docs/TDD.md 7.5.5). */
export interface AccessTokenClaims {
  /** User id. */
  sub: string;
  username: string;
  role: Role;
}

/** Issues signed access tokens (HS256 JWT in infrastructure). */
export interface TokenService {
  sign(claims: AccessTokenClaims): Promise<string>;
}
