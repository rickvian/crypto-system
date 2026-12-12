import { Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { readSeedOptions, seedAdmin, SeedUserDelegate } from './seed';

type FakeRow = { id: string; username: string; role: Role; hash: string };

/** In-memory stand-in for the users table with upsert-by-username semantics. */
function fakeUsers(rows: Map<string, FakeRow>): SeedUserDelegate {
  return {
    upsert: ({ where, update, create }) => {
      const existing = rows.get(where.username);
      const row: FakeRow = existing
        ? { ...existing, role: update.role, hash: update.passwordHash }
        : {
            id: `id-${rows.size + 1}`,
            username: create.username,
            role: create.role,
            hash: create.passwordHash,
          };
      rows.set(where.username, row);
      return Promise.resolve({ id: row.id, username: row.username, role: row.role });
    },
  };
}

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
    it('accepts an ADMIN_PASSWORD of exactly 72 UTF-8 bytes [edge case]', () => {
      const password = 'a'.repeat(72);
      expect(readSeedOptions({ ADMIN_USERNAME: 'admin', ADMIN_PASSWORD: password }).password).toBe(
        password,
      );
    });

    it('rejects an ADMIN_PASSWORD over 72 UTF-8 bytes even when it has fewer characters [edge case]', () => {
      expect(() =>
        readSeedOptions({ ADMIN_USERNAME: 'admin', ADMIN_PASSWORD: 'é'.repeat(37) }),
      ).toThrow('72 UTF-8 bytes');
    });

    it('rejects an ADMIN_USERNAME longer than 64 characters [edge case]', () => {
      expect(() =>
        readSeedOptions({ ADMIN_USERNAME: 'a'.repeat(65), ADMIN_PASSWORD: 'secret-pass' }),
      ).toThrow('ADMIN_USERNAME');
    });

    it('rejects BCRYPT_ROUNDS outside 4 to 15 [edge case]', () => {
      for (const rounds of ['3', '16']) {
        expect(() =>
          readSeedOptions({
            ADMIN_USERNAME: 'admin',
            ADMIN_PASSWORD: 'secret-pass',
            BCRYPT_ROUNDS: rounds,
          }),
        ).toThrow('BCRYPT_ROUNDS');
      }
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

    it('stores a bcrypt hash that verifies against the configured password [happy path]', async () => {
      const rows = new Map<string, FakeRow>();
      const users = fakeUsers(rows);

      await seedAdmin(users, { username: 'admin', password: 'secret-pass', bcryptRounds: 4 });

      const stored = rows.get('admin');
      expect(stored?.role).toBe(Role.ADMIN);
      await expect(bcrypt.compare('secret-pass', stored?.hash ?? '')).resolves.toBe(true);
    });

    it('is idempotent: running twice leaves one admin row [edge case]', async () => {
      const rows = new Map<string, FakeRow>();
      const users = fakeUsers(rows);
      const options = { username: 'admin', password: 'secret-pass', bcryptRounds: 4 };

      const first = await seedAdmin(users, options);
      const second = await seedAdmin(users, options);

      expect(rows.size).toBe(1);
      expect(second.id).toBe(first.id);
    });

    it('promotes an existing USER with the same username to ADMIN [edge case]', async () => {
      const rows = new Map([
        ['admin', { id: 'u-1', username: 'admin', role: Role.USER, hash: '' }],
      ]);
      const users = fakeUsers(rows);

      const admin = await seedAdmin(users, {
        username: 'admin',
        password: 'secret-pass',
        bcryptRounds: 4,
      });

      expect(admin).toEqual({ id: 'u-1', username: 'admin', role: Role.ADMIN });
      expect(rows.size).toBe(1);
    });
  });
});
