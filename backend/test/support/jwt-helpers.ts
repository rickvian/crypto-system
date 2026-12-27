import { JwtService } from '@nestjs/jwt';

export const JWT_SECRET = 'integration-test-jwt-secret-at-least-32-characters';

/** Decodes a JWT payload without verifying it (assertions only). */
export function decodeJwt(token: string): Record<string, unknown> {
  return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')) as Record<
    string,
    unknown
  >;
}

/** Signs arbitrary claims with the test secret, for expired and wrong-algorithm tokens. */
export function signRaw(
  payload: Record<string, unknown>,
  algorithm: 'HS256' | 'HS512' = 'HS256',
): string {
  return new JwtService({ secret: JWT_SECRET }).sign(payload, { algorithm });
}

/** An unsigned token with alg none. */
export function unsignedToken(payload: Record<string, unknown>): string {
  const encode = (value: object): string =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode(payload)}.`;
}
