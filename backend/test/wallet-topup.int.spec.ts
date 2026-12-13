import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { createTestApp } from './support/test-app';
import { createTestDatabase, dropTestDatabase } from './support/test-database';
import {
  ledgerFor,
  RegisteredUser,
  registerUser,
  setBalance,
  storedBalance,
} from './support/wallet-helpers';

describe('POST /topup (real PostgreSQL)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let counter = 0;

  beforeAll(async () => {
    prisma = await createTestDatabase();
    app = await createTestApp();
  });

  afterAll(async () => {
    await app?.close();
    await dropTestDatabase(prisma);
  });

  const freshUser = (): Promise<RegisteredUser> => registerUser(app, prisma, `topup${++counter}`);
  const topup = (user: RegisteredUser | null, body: unknown) => {
    const req = request(app.getHttpServer()).post('/topup');
    return (user ? req.set('Authorization', `Bearer ${user.token}`) : req).send(body as object);
  };

  it('credits an integer amount, returns 204 with no body, and writes a TOPUP row [happy path]', async () => {
    const user = await freshUser();
    const res = await topup(user, { amount: 1000 }).expect(204);
    expect(res.text).toBe('');
    expect(await storedBalance(prisma, user.id)).toBe('1000');
    expect(await ledgerFor(prisma, user.id)).toEqual([
      { type: 'TOPUP', fromUserId: null, toUserId: user.id, amount: '1000' },
    ]);
  });

  it('credits an 8-decimal amount exactly [happy path]', async () => {
    const user = await freshUser();
    await topup(user, { amount: 0.12345678 }).expect(204);
    await topup(user, { amount: 1.87654322 }).expect(204);
    expect(await storedBalance(prisma, user.id)).toBe('2');
  });

  it.each([
    ['the smallest unit 0.00000001', 0.00000001, '0.00000001'],
    ['the largest allowed 9999999.99999999', 9999999.99999999, '9999999.99999999'],
  ])('accepts %s [edge case]', async (_label, amount, stored) => {
    const user = await freshUser();
    await topup(user, { amount }).expect(204);
    expect(await storedBalance(prisma, user.id)).toBe(stored);
  });

  it.each([
    ['0', { amount: 0 }],
    ['-1', { amount: -1 }],
    ['10000000 (exclusive maximum)', { amount: 10_000_000 }],
    ['10000001', { amount: 10_000_001 }],
    ['9 decimal places', { amount: 1.123456789 }],
    ['1e-9 in exponent notation', { amount: 1e-9 }],
    ['a numeric string', { amount: '100' }],
    ['a boolean', { amount: true }],
    ['null', { amount: null }],
    ['a missing amount', {}],
    ['an unknown property', { amount: 5, currency: 'BTC' }],
  ])('rejects %s with 400 and changes nothing [unhappy path]', async (_label, body) => {
    const user = await freshUser();
    const res = await topup(user, body).expect(400);
    expect(res.body).toMatchObject({ statusCode: 400, error: 'Bad Request' });
    expect(await storedBalance(prisma, user.id)).toBe('0');
    expect(await ledgerFor(prisma, user.id)).toEqual([]);
  });

  it('rejects a non-JSON-object body with 400 [unhappy path]', async () => {
    const user = await freshUser();
    await request(app.getHttpServer())
      .post('/topup')
      .set('Authorization', `Bearer ${user.token}`)
      .set('Content-Type', 'application/json')
      .send('{"amount": 5')
      .expect(400);
  });

  it('rejects a missing or invalid token with 401 [unhappy path]', async () => {
    await topup(null, { amount: 5 }).expect(401);
    await request(app.getHttpServer())
      .post('/topup')
      .set('Authorization', 'Bearer not-a-jwt')
      .send({ amount: 5 })
      .expect(401);
  });

  it('returns 400 instead of a database overflow when DECIMAL(24,8) would be exceeded [edge case]', async () => {
    const user = await freshUser();
    await setBalance(prisma, user.id, '9999999999999999');
    const res = await topup(user, { amount: 1 }).expect(400);
    expect(res.body.message).toContain('maximum');
    expect(await storedBalance(prisma, user.id)).toBe('9999999999999999');
  });
});
