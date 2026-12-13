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

describe('POST /transfer (real PostgreSQL)', () => {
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

  /** A sender with the given balance and a recipient with 0. */
  async function pair(senderBalance: string): Promise<[RegisteredUser, RegisteredUser]> {
    counter += 1;
    const sender = await registerUser(app, prisma, `sender${counter}`);
    const recipient = await registerUser(app, prisma, `recipient${counter}`);
    await setBalance(prisma, sender.id, senderBalance);
    return [sender, recipient];
  }

  const transfer = (user: RegisteredUser | null, body: unknown) => {
    const req = request(app.getHttpServer()).post('/transfer');
    return (user ? req.set('Authorization', `Bearer ${user.token}`) : req).send(body as object);
  };

  async function expectUnchanged(
    sender: RegisteredUser,
    recipient: RegisteredUser,
    balance: string,
  ) {
    expect(await storedBalance(prisma, sender.id)).toBe(balance);
    expect(await storedBalance(prisma, recipient.id)).toBe('0');
    expect(await ledgerFor(prisma, sender.id)).toEqual([]);
  }

  it('debits the sender, credits the recipient, writes a TRANSFER row, and returns 204 [happy path]', async () => {
    const [sender, recipient] = await pair('100');
    const res = await transfer(sender, { to_username: recipient.username, amount: 30 }).expect(204);
    expect(res.text).toBe('');
    expect(await storedBalance(prisma, sender.id)).toBe('70');
    expect(await storedBalance(prisma, recipient.id)).toBe('30');
    expect(await ledgerFor(prisma, sender.id)).toEqual([
      { type: 'TRANSFER', fromUserId: sender.id, toUserId: recipient.id, amount: '30' },
    ]);
  });

  it('drains the full balance to exactly 0 [edge case]', async () => {
    const [sender, recipient] = await pair('42.12345678');
    await transfer(sender, { to_username: recipient.username, amount: 42.12345678 }).expect(204);
    expect(await storedBalance(prisma, sender.id)).toBe('0');
    expect(await storedBalance(prisma, recipient.id)).toBe('42.12345678');
  });

  it('moves 8-decimal fractions without float drift [edge case]', async () => {
    const [sender, recipient] = await pair('1');
    for (const amount of [0.1, 0.2, 0.00000001]) {
      await transfer(sender, { to_username: recipient.username, amount }).expect(204);
    }
    expect(await storedBalance(prisma, sender.id)).toBe('0.69999999');
    expect(await storedBalance(prisma, recipient.id)).toBe('0.30000001');
  });

  it('trims surrounding whitespace from to_username [edge case]', async () => {
    const [sender, recipient] = await pair('10');
    await transfer(sender, { to_username: ` ${recipient.username} `, amount: 1 }).expect(204);
    expect(await storedBalance(prisma, recipient.id)).toBe('1');
  });

  it('rejects an insufficient balance with 400 and changes nothing [unhappy path]', async () => {
    const [sender, recipient] = await pair('10');
    const res = await transfer(sender, {
      to_username: recipient.username,
      amount: 10.00000001,
    }).expect(400);
    expect(res.body).toEqual({
      statusCode: 400,
      message: 'Insufficient balance',
      error: 'Bad Request',
    });
    await expectUnchanged(sender, recipient, '10');
  });

  it('rejects a transfer from a zero balance with 400 [unhappy path]', async () => {
    const [sender, recipient] = await pair('0');
    await transfer(sender, { to_username: recipient.username, amount: 0.00000001 }).expect(400);
    await expectUnchanged(sender, recipient, '0');
  });

  it('rejects an unknown recipient with 404 [unhappy path]', async () => {
    const [sender] = await pair('10');
    const res = await transfer(sender, { to_username: 'ghost', amount: 1 }).expect(404);
    expect(res.body).toEqual({
      statusCode: 404,
      message: 'Destination user not found',
      error: 'Not Found',
    });
    expect(await storedBalance(prisma, sender.id)).toBe('10');
  });

  it('rejects a self-transfer with 400 [unhappy path]', async () => {
    const [sender, recipient] = await pair('10');
    const res = await transfer(sender, { to_username: sender.username, amount: 1 }).expect(400);
    expect(res.body).toEqual({
      statusCode: 400,
      message: 'Cannot transfer to yourself',
      error: 'Bad Request',
    });
    await expectUnchanged(sender, recipient, '10');
  });

  it('checks the recipient before the balance: unknown recipient with no funds is 404 [edge case]', async () => {
    const [sender] = await pair('0');
    await transfer(sender, { to_username: 'ghost', amount: 5 }).expect(404);
  });

  it.each([
    ['amount 0', { amount: 0 }],
    ['a negative amount', { amount: -1 }],
    ['9 decimal places', { amount: 0.123456789 }],
    ['1e-9 in exponent notation', { amount: 1e-9 }],
    ['a string amount', { amount: '5' }],
    ['a boolean amount', { amount: false }],
    ['a null amount', { amount: null }],
    ['a missing amount', {}],
    ['a missing to_username', { to_username: undefined, amount: 1 }],
    ['a blank to_username', { to_username: '   ', amount: 1 }],
    ['a non-string to_username', { to_username: 42, amount: 1 }],
    ['an unknown property', { amount: 1, memo: 'hi' }],
  ])('rejects %s with 400 and changes nothing [unhappy path]', async (_label, overrides) => {
    const [sender, recipient] = await pair('10');
    const body: Record<string, unknown> = { to_username: recipient.username, ...overrides };
    const res = await transfer(sender, body).expect(400);
    expect(res.body).toMatchObject({ statusCode: 400, error: 'Bad Request' });
    await expectUnchanged(sender, recipient, '10');
  });

  it('validates the body before looking up the recipient (400 before 404) [edge case]', async () => {
    const [sender] = await pair('10');
    await transfer(sender, { to_username: 'ghost', amount: -1 }).expect(400);
  });

  it('rejects a missing or invalid token with 401 [unhappy path]', async () => {
    const [, recipient] = await pair('10');
    await transfer(null, { to_username: recipient.username, amount: 1 }).expect(401);
    await request(app.getHttpServer())
      .post('/transfer')
      .set('Authorization', 'Basic abc')
      .send({ to_username: recipient.username, amount: 1 })
      .expect(401);
  });

  it('rejects a token whose sender was deleted with 401 [edge case]', async () => {
    const ghost = await registerUser(app, prisma, 'deleted-sender');
    const [, recipient] = await pair('0');
    await prisma.user.delete({ where: { id: ghost.id } });
    await transfer(ghost, { to_username: recipient.username, amount: 1 }).expect(401);
  });

  it('allows a transfer above the topup limit when the balance covers it [edge case]', async () => {
    const [sender, recipient] = await pair('20000000');
    await transfer(sender, { to_username: recipient.username, amount: 15_000_000 }).expect(204);
    expect(await storedBalance(prisma, recipient.id)).toBe('15000000');
  });

  it('keeps CHECK (balance >= 0) as the last line of defense against direct SQL [edge case]', async () => {
    const [sender] = await pair('1');
    await expect(
      prisma.$executeRaw`UPDATE users SET balance = -0.00000001 WHERE id = ${sender.id}::uuid`,
    ).rejects.toThrow(/users_balance_non_negative_check/);
    expect(await storedBalance(prisma, sender.id)).toBe('1');
  });
});
