import { JwtModuleOptions } from '@nestjs/jwt';
import type { StringValue } from 'ms';

/** The only signing and verification algorithm (docs/TDD.md 7.5.5). */
export const JWT_ALGORITHM = 'HS256';

/**
 * Converts JWT_EXPIRES_IN for jsonwebtoken. A bare number such as "3600" means seconds in our
 * env contract, but jsonwebtoken would read the string form as milliseconds, so it becomes a number.
 */
export function toJwtExpiresIn(value: string): number | StringValue {
  return /^\d+$/.test(value) ? Number(value) : (value as StringValue);
}

export function buildJwtModuleOptions(secret: string, expiresIn: string): JwtModuleOptions {
  return {
    secret,
    signOptions: { algorithm: JWT_ALGORITHM, expiresIn: toJwtExpiresIn(expiresIn) },
    verifyOptions: { algorithms: [JWT_ALGORITHM] },
  };
}
