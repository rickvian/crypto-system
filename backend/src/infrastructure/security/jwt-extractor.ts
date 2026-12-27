import { Request } from 'express';
import { ExtractJwt, JwtFromRequestFunction } from 'passport-jwt';

/** Compact JWS shape: three base64url segments (the signature segment may be empty for alg none). */
const COMPACT_JWT = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/;

const fromBearer = ExtractJwt.fromAuthHeaderAsBearerToken();

/**
 * Token extraction order (docs/TDD.md 7.2):
 * 1. Authorization: Bearer <token> (RFC 6750, scheme matched case-insensitively).
 * 2. A raw JWT, only when the header value has no scheme prefix (no whitespace) and looks like a JWT.
 * 3. Anything else (Basic, Token, an empty Bearer, a missing header) extracts nothing, so the guard returns 401.
 */
export const extractJwtFromRequest: JwtFromRequestFunction<Request> = (request) => {
  const bearer = fromBearer(request);
  if (bearer) {
    return bearer;
  }
  const header = request.headers.authorization;
  if (typeof header !== 'string') {
    return null;
  }
  const value = header.trim();
  return COMPACT_JWT.test(value) ? value : null;
};
