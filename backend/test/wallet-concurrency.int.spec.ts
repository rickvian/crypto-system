import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import request from 'supertest';
import { createTestApp } from './support/test-app';
import { createTestDatabase, dropTestDatabase } from './support/test-database';
import { RegisteredUser, registerUser, setBalance, storedBalance } from './support/wallet-helpers';

/**
 * Concurrency against real PostgreSQL. The server listens on a real port so every request in a
 * burst opens its own connection and runs its own interactive transaction in parallel.
 */
describe('Wallet concurrency (real PostgreSQL)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let baseUrl: string;

  beforeAll(async () => {
    prisma = await createTestDatabase();
    app = await createTestApp();
    await app.listen(0, '127.0.0.1');
    const address = (app.getHttpServer() as Server).address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    await app?.close();
    await dropTestDatabase(prisma);
  });

  const transfer = (from: RegisteredUser, to: RegisteredUser, amount: number) =>
    request(baseUrl)
      .post('/transfer')
      .set('Authorization', `Bearer ${from.token}`)
      .send({ to_username: to.username, amount });
  const topup = (user: RegisteredUser, amount: number) =>
    request(baseUrl).post('/topup').set('Authorization', `Bearer ${user.token}`).send({ amount });

  const countStatuses = (statuses: number[]) =>
    statuses.reduce<Record<number, number>>((acc, s) => ({ ...acc, [s]: (acc[s] ?? 0) + 1 }), {});

  async function transferSum(fromUserId: string): Promise<string> {
    const agg = await prisma.transaction.aggregate({
      where: { type: 'TRANSFER', fromUserId },
      _sum: { amount: true },
    });
    return agg._sum.amount?.toFixed() ?? '0';
  }

  it('lets only the affordable subset of 20 parallel double-spend transfers succeed [edge case]', async () => {
    const sender = await registerUser(app, prisma, 'burst-sender');
    const recipient = await registerUser(app, prisma, 'burst-recipient');
    await setBalance(prisma, sender.id, '100');

    const results = await Promise.all(
      Array.from({ length: 20 }, () => transfer(sender, recipient, 10)),
    );

    expect(countStatuses(results.map((r) => r.status))).toEqual({ 204: 10, 400: 10 });
    for (const rejected of results.filter((r) => r.status === 400)) {
      expect(rejected.body.message).toBe('Insufficient balance');
    }
    expect(await storedBalance(prisma, sender.id)).toBe('0');
    expect(await storedBalance(prisma, recipient.id)).toBe('100');
    expect(await prisma.transaction.count({ where: { fromUserId: sender.id } })).toBe(10);
    expect(await transferSum(sender.id)).toBe('100');
  });

  it('conserves the total when fractional parallel transfers exceed the balance [edge case]', async () => {
    const sender = await registerUser(app, prisma, 'fraction-sender');
    const recipient = await registerUser(app, prisma, 'fraction-recipient');
    await setBalance(prisma, sender.id, '100');

    const results = await Promise.all(
      Array.from({ length: 25 }, () => transfer(sender, recipient, 7.5)),
    );

    // 13 x 7.5 = 97.5 fits, a 14th would need 105.
    expect(countStatuses(results.map((r) => r.status))).toEqual({ 204: 13, 400: 12 });
    const senderBalance = await storedBalance(prisma, sender.id);
    const recipientBalance = await storedBalance(prisma, recipient.id);
    expect(senderBalance).toBe('2.5');
    expect(recipientBalance).toBe('97.5');
    expect(Number(senderBalance) + Number(recipientBalance)).toBe(100);
    expect(await transferSum(sender.id)).toBe(recipientBalance);
  });

  it('completes opposite-direction transfers (A -> B and B -> A) in parallel without deadlock [edge case]', async () => {
    const a = await registerUser(app, prisma, 'bidirectional-a');
    const b = await registerUser(app, prisma, 'bidirectional-b');
    await setBalance(prisma, a.id, '100');
    await setBalance(prisma, b.id, '100');

    const results = await Promise.all(
      Array.from({ length: 20 }, (_, i) => (i % 2 === 0 ? transfer(a, b, 5) : transfer(b, a, 3))),
    );

    // Each side sends at most 10 x 5 = 50 from 100, so every transfer is affordable in any order.
    expect(countStatuses(results.map((r) => r.status))).toEqual({ 204: 20 });
    expect(await storedBalance(prisma, a.id)).toBe('80');
    expect(await storedBalance(prisma, b.id)).toBe('120');
    expect(await prisma.transaction.count({ where: { type: 'TRANSFER', fromUserId: a.id } })).toBe(
      10,
    );
    expect(await prisma.transaction.count({ where: { type: 'TRANSFER', fromUserId: b.id } })).toBe(
      10,
    );
  });

  it('keeps concurrent topups and transfers on one wallet atomic and exact [edge case]', async () => {
    const user = await registerUser(app, prisma, 'mixed-user');
    const other = await registerUser(app, prisma, 'mixed-other');
    await setBalance(prisma, user.id, '50');

    const requests = [
      ...Array.from({ length: 10 }, () => topup(user, 10.00000001)),
      ...Array.from({ length: 10 }, () => transfer(user, other, 5)),
    ];
    const results = await Promise.all(requests);

    // The starting 50 covers every transfer whatever order the topups land in.
    expect(countStatuses(results.map((r) => r.status))).toEqual({ 204: 20 });
    expect(await storedBalance(prisma, user.id)).toBe('100.0000001');
    expect(await storedBalance(prisma, other.id)).toBe('50');
    expect(await prisma.transaction.count({ where: { toUserId: user.id, type: 'TOPUP' } })).toBe(
      10,
    );
    expect(await transferSum(user.id)).toBe('50');
  });
});
