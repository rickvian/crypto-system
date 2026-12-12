import { Role } from '@prisma/client';
import { readSeedOptions, seedAdmin, SeedUserDelegate } from './seed';

describe('seed', () => {
  describe('readSeedOptions', () => {
    it('reads admin credentials and bcrypt rounds from the environment [happy path]', () => {
      expect(
        readSeedOptions({
          ADMIN_USERNAME: ' admin ',
          ADMIN_PASSWORD: 'secret-pass',
          BCRYPT_ROUNDS: '12',
        }),
      ).toEqual({ username: 'admin', password: 'secret-pass', bcryptRounds: 12 });
    });

    it('defaults BCRYPT_ROUNDS to 10 [edge case]', () => {
      expect(
        readSeedOptions({ ADMIN_USERNAME: 'admin', ADMIN_PASSWORD: 'secret-pass' }).bcryptRounds,
      ).toBe(10);
    });

    it('rejects a missing ADMIN_USERNAME [unhappy path]', () => {
      expect(() => readSeedOptions({ ADMIN_PASSWORD: 'secret-pass' })).toThrow('ADMIN_USERNAME');
    });

    it('rejects a missing or short ADMIN_PASSWORD [unhappy path]', () => {
      expect(() => readSeedOptions({ ADMIN_USERNAME: 'admin' })).toThrow('ADMIN_PASSWORD');
      expect(() => readSeedOptions({ ADMIN_USERNAME: 'admin', ADMIN_PASSWORD: 'short' })).toThrow(
        'ADMIN_PASSWORD',
      );
    });

    it('rejects a non-integer BCRYPT_ROUNDS [unhappy path]', () => {
      expect(() =>
        readSeedOptions({
          ADMIN_USERNAME: 'admin',
          ADMIN_PASSWORD: 'secret-pass',
          BCRYPT_ROUNDS: 'ten',
        }),
      ).toThrow('BCRYPT_ROUNDS');
    });
  });

  describe('seedAdmin', () => {
    it('upserts the admin with role ADMIN and a hashed password [happy path]', async () => {
      const upsert = jest
        .fn()
        .mockResolvedValue({ id: 'id-1', username: 'admin', role: Role.ADMIN });
      const users: SeedUserDelegate = { upsert };
      const hash = jest.fn().mockResolvedValue('hashed');

      const admin = await seedAdmin(
        users,
        { username: 'admin', password: 'secret-pass', bcryptRounds: 10 },
        hash,
      );

      expect(hash).toHaveBeenCalledWith('secret-pass', 10);
      expect(upsert).toHaveBeenCalledWith({
        where: { username: 'admin' },
        update: { role: Role.ADMIN, passwordHash: 'hashed' },
        create: { username: 'admin', role: Role.ADMIN, passwordHash: 'hashed' },
      });
      expect(admin.role).toBe(Role.ADMIN);
    });

    it('propagates database errors [unhappy path]', async () => {
      const users: SeedUserDelegate = { upsert: jest.fn().mockRejectedValue(new Error('db down')) };
      await expect(
        seedAdmin(users, { username: 'admin', password: 'secret-pass', bcryptRounds: 4 }, () =>
          Promise.resolve('hashed'),
        ),
      ).rejects.toThrow('db down');
    });
  });
});
