import { JwtService } from '@nestjs/jwt';
import { buildJwtModuleOptions, toJwtExpiresIn } from './jwt-options';

const SECRET = 'unit-test-secret-that-is-at-least-32-chars';

describe('jwt options', () => {
  it('toJwtExpiresIn keeps a duration with a unit as a string [happy path]', () => {
    expect(toJwtExpiresIn('24h')).toBe('24h');
  });

  it('toJwtExpiresIn turns a bare number into seconds instead of milliseconds [edge case]', () => {
    expect(toJwtExpiresIn('3600')).toBe(3600);
  });

  it('buildJwtModuleOptions signs HS256 tokens whose exp follows JWT_EXPIRES_IN [happy path]', () => {
    const jwt = new JwtService(buildJwtModuleOptions(SECRET, '3600'));
    const token = jwt.sign({ sub: 'user-id' });
    const header = JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString());
    const payload = jwt.verify<{ iat: number; exp: number }>(token);
    expect(header.alg).toBe('HS256');
    expect(payload.exp - payload.iat).toBe(3600);
  });

  it('buildJwtModuleOptions verification rejects a token signed with HS512 [unhappy path]', () => {
    const jwt = new JwtService(buildJwtModuleOptions(SECRET, '24h'));
    const hs512 = new JwtService({ secret: SECRET }).sign({ sub: 'x' }, { algorithm: 'HS512' });
    expect(() => jwt.verify<{ sub: string }>(hs512)).toThrow();
  });
});
