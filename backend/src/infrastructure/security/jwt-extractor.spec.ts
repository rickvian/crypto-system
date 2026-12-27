import { Request } from 'express';
import { extractJwtFromRequest } from './jwt-extractor';

const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.c2lnbmF0dXJl';

function withAuthorization(value?: string): Request {
  return { headers: value === undefined ? {} : { authorization: value } } as Request;
}

describe('extractJwtFromRequest', () => {
  it('extracts the token from Authorization: Bearer <token> [happy path]', () => {
    expect(extractJwtFromRequest(withAuthorization(`Bearer ${JWT}`))).toBe(JWT);
  });

  it('extracts a raw scheme-less JWT as the compatibility fallback [happy path]', () => {
    expect(extractJwtFromRequest(withAuthorization(JWT))).toBe(JWT);
  });

  it('matches the Bearer scheme case-insensitively [edge case]', () => {
    expect(extractJwtFromRequest(withAuthorization(`bearer ${JWT}`))).toBe(JWT);
    expect(extractJwtFromRequest(withAuthorization(`BEARER ${JWT}`))).toBe(JWT);
  });

  it('rejects other schemes such as Basic and Token [unhappy path]', () => {
    expect(extractJwtFromRequest(withAuthorization(`Basic ${JWT}`))).toBeNull();
    expect(extractJwtFromRequest(withAuthorization(`Token ${JWT}`))).toBeNull();
  });

  it('rejects a missing, empty, or scheme-only header [unhappy path]', () => {
    expect(extractJwtFromRequest(withAuthorization())).toBeNull();
    expect(extractJwtFromRequest(withAuthorization(''))).toBeNull();
    expect(extractJwtFromRequest(withAuthorization('Bearer'))).toBeNull();
    expect(extractJwtFromRequest(withAuthorization('Bearer '))).toBeNull();
  });

  it('rejects a raw value that is not shaped like a JWT [edge case]', () => {
    expect(extractJwtFromRequest(withAuthorization('not-a-jwt'))).toBeNull();
    expect(extractJwtFromRequest(withAuthorization('a.b'))).toBeNull();
  });
});
