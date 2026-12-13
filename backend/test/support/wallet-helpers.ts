import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { Server } from 'node:http';
import request from 'supertest';

export interface RegisteredUser {
  id: string;
  username: string;
  token: string;
}

/** Registers a user through POST /user and returns its id and token. */
export async function registerUser(
  app: INestApplication,
  prisma: PrismaClient,
  username: string,
): Promise<RegisteredUser> {
  const res = await request(app.getHttpServer() as Server)
    .post('/user')
    .send({ username })
    .expect(201);
  const row = await prisma.user.findUniqueOrThrow({ where: { username } });
  return { id: row.id, username, token: (res.body as { token: string }).token };
}

/** Sets a balance directly in the database (arrange step for wallet tests). */
export async function setBalance(prisma: PrismaClient, userId: string, balance: string) {
  await prisma.user.update({ where: { id: userId }, data: { balance } });
}

/** Exact stored balance as a plain decimal string ("100.5", "0.00000001", "0"). */
export async function storedBalance(prisma: PrismaClient, userId: string): Promise<string> {
  const row = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  return row.balance.toFixed();
}

/** Ledger rows touching a user, oldest first, with amounts as plain decimal strings. */
export async function ledgerFor(prisma: PrismaClient, userId: string) {
  const rows = await prisma.transaction.findMany({
    where: { OR: [{ fromUserId: userId }, { toUserId: userId }] },
    orderBy: { createdAt: 'asc' },
  });
  return rows.map((row) => ({
    type: row.type,
    fromUserId: row.fromUserId,
    toUserId: row.toUserId,
    amount: row.amount.toFixed(),
  }));
}
