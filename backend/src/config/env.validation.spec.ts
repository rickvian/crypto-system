import { MIN_JWT_SECRET_LENGTH, validateEnv } from './env.validation';

const validEnv = (): Record<string, unknown> => ({
  DATABASE_URL: 'postgresql://wallet:wallet@localhost:5432/wallet?schema=public',
  JWT_SECRET: 'x'.repeat(MIN_JWT_SECRET_LENGTH),
  ADMIN_USERNAME: 'admin',
  ADMIN_PASSWORD: 'admin-password',
});

describe('validateEnv', () => {
  describe('happy paths', () => {
    it('accepts a valid environment and applies defaults [happy path]', () => {
      const env = validateEnv(validEnv());
      expect(env.PORT).toBe(3000);
      expect(env.JWT_EXPIRES_IN).toBe('24h');
      expect(env.BCRYPT_ROUNDS).toBe(10);
      expect(env.CORS_ORIGIN).toBe('http://localhost:5173');
    });

    it('converts numeric strings from process.env [happy path]', () => {
      const env = validateEnv({
        ...validEnv(),
        PORT: '8080',
        BCRYPT_ROUNDS: '12',
        JWT_EXPIRES_IN: '30m',
      });
      expect(env.PORT).toBe(8080);
      expect(env.BCRYPT_ROUNDS).toBe(12);
      expect(env.JWT_EXPIRES_IN).toBe('30m');
    });

    it('accepts a JWT_SECRET of exactly the minimum length [edge case]', () => {
      expect(() =>
        validateEnv({ ...validEnv(), JWT_SECRET: 'y'.repeat(MIN_JWT_SECRET_LENGTH) }),
      ).not.toThrow();
    });
  });

  describe('unhappy paths', () => {
    it('rejects a missing DATABASE_URL [unhappy path]', () => {
      const env = validEnv();
      delete env.DATABASE_URL;
      expect(() => validateEnv(env)).toThrow(/DATABASE_URL/);
    });

    it('rejects a non-PostgreSQL DATABASE_URL [unhappy path]', () => {
      expect(() => validateEnv({ ...validEnv(), DATABASE_URL: 'mysql://localhost/db' })).toThrow(
        /DATABASE_URL/,
      );
    });

    it('rejects a missing JWT_SECRET [unhappy path]', () => {
      const env = validEnv();
      delete env.JWT_SECRET;
      expect(() => validateEnv(env)).toThrow(/JWT_SECRET/);
    });

    it('rejects a JWT_SECRET shorter than 32 characters [unhappy path]', () => {
      expect(() =>
        validateEnv({ ...validEnv(), JWT_SECRET: 'z'.repeat(MIN_JWT_SECRET_LENGTH - 1) }),
      ).toThrow('JWT_SECRET must be at least 32 characters');
    });

    it('rejects an invalid JWT_EXPIRES_IN [unhappy path]', () => {
      expect(() => validateEnv({ ...validEnv(), JWT_EXPIRES_IN: 'one day' })).toThrow(
        /JWT_EXPIRES_IN/,
      );
    });

    it('rejects missing admin credentials [unhappy path]', () => {
      const env = validEnv();
      delete env.ADMIN_USERNAME;
      delete env.ADMIN_PASSWORD;
      expect(() => validateEnv(env)).toThrow(
        /ADMIN_USERNAME[\s\S]*ADMIN_PASSWORD|ADMIN_PASSWORD[\s\S]*ADMIN_USERNAME/,
      );
    });

    it('rejects a short ADMIN_PASSWORD [unhappy path]', () => {
      expect(() => validateEnv({ ...validEnv(), ADMIN_PASSWORD: 'short' })).toThrow(
        /ADMIN_PASSWORD/,
      );
    });

    it('rejects a non-numeric or out-of-range BCRYPT_ROUNDS [unhappy path]', () => {
      expect(() => validateEnv({ ...validEnv(), BCRYPT_ROUNDS: 'ten' })).toThrow(/BCRYPT_ROUNDS/);
      expect(() => validateEnv({ ...validEnv(), BCRYPT_ROUNDS: '31' })).toThrow(/BCRYPT_ROUNDS/);
    });

    it('rejects an invalid PORT [unhappy path]', () => {
      expect(() => validateEnv({ ...validEnv(), PORT: '70000' })).toThrow(/PORT/);
    });

    it('rejects a whitespace-only JWT_SECRET [edge case]', () => {
      expect(() =>
        validateEnv({ ...validEnv(), JWT_SECRET: ' '.repeat(MIN_JWT_SECRET_LENGTH) }),
      ).toThrow('JWT_SECRET must be at least 32 characters');
    });

    it('rejects a whitespace-only ADMIN_USERNAME [edge case]', () => {
      expect(() => validateEnv({ ...validEnv(), ADMIN_USERNAME: '   ' })).toThrow(/ADMIN_USERNAME/);
    });

    it('rejects zero-duration JWT_EXPIRES_IN values [edge case]', () => {
      expect(() => validateEnv({ ...validEnv(), JWT_EXPIRES_IN: '0' })).toThrow(/JWT_EXPIRES_IN/);
      expect(() => validateEnv({ ...validEnv(), JWT_EXPIRES_IN: '0h' })).toThrow(/JWT_EXPIRES_IN/);
    });

    it('rejects blank or comma-only CORS_ORIGIN values [edge case]', () => {
      expect(() => validateEnv({ ...validEnv(), CORS_ORIGIN: '   ' })).toThrow(/CORS_ORIGIN/);
      expect(() => validateEnv({ ...validEnv(), CORS_ORIGIN: ',,,' })).toThrow(/CORS_ORIGIN/);
    });

    it('rejects an ADMIN_PASSWORD exceeding 72 UTF-8 bytes [edge case]', () => {
      expect(() => validateEnv({ ...validEnv(), ADMIN_PASSWORD: '🔐'.repeat(19) })).toThrow(
        /72 UTF-8 bytes/,
      );
    });

    it('lists every invalid variable in one error [edge case]', () => {
      expect(() => validateEnv({})).toThrow(/DATABASE_URL[\s\S]*JWT_SECRET/);
    });
  });
});
