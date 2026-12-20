import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { Server } from 'node:http';
import request from 'supertest';
import { createTestApp } from './support/test-app';
import { createTestDatabase, dropTestDatabase } from './support/test-database';
import { registerUser, setBalance } from './support/wallet-helpers';

describe('Phase 4 Stoplight report endpoints (real PostgreSQL)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = await createTestDatabase();
    app = await createTestApp();
  });

  afterAll(async () => {
    await app?.close();
    await dropTestDatabase(prisma);
  });

  const http = () => request(app.getHttpServer() as Server);

  describe('GET /top_transactions_per_user', () => {
    it('returns empty array when user only has topups and no transfers [edge case]', async () => {
      const solo = await registerUser(app, prisma, 'solo_topup');
      await http()
        .post('/topup')
        .set('Authorization', `Bearer ${solo.token}`)
        .send({ amount: 500 })
        .expect(204);

      const res = await http()
        .get('/top_transactions_per_user')
        .set('Authorization', `Bearer ${solo.token}`)
        .expect(200);

      expect(res.body).toEqual([]);
    });

    it('returns credits positive and debits negative ordered by ABS(amount) DESC, excluding topups [happy path]', async () => {
      const alice = await registerUser(app, prisma, 'rpt_alice');
      const bob = await registerUser(app, prisma, 'rpt_bob');
      await registerUser(app, prisma, 'rpt_carol');

      await http()
        .post('/topup')
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ amount: 1000 })
        .expect(204);
      await http()
        .post('/topup')
        .set('Authorization', `Bearer ${bob.token}`)
        .send({ amount: 1000 })
        .expect(204);

      // alice sends 80 to bob (debit -80, counterparty rpt_bob)
      await http()
        .post('/transfer')
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ to_username: 'rpt_bob', amount: 80 })
        .expect(204);

      // bob sends 100.5 to alice (credit +100.5, counterparty rpt_bob)
      await http()
        .post('/transfer')
        .set('Authorization', `Bearer ${bob.token}`)
        .send({ to_username: 'rpt_alice', amount: 100.5 })
        .expect(204);

      // alice sends 200 to carol (debit -200, counterparty rpt_carol)
      await http()
        .post('/transfer')
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ to_username: 'rpt_carol', amount: 200 })
        .expect(204);

      const res = await http()
        .get('/top_transactions_per_user')
        .set('Authorization', `Bearer ${alice.token}`)
        .expect(200);

      expect(res.body).toEqual([
        { username: 'rpt_carol', amount: -200 },
        { username: 'rpt_bob', amount: 100.5 },
        { username: 'rpt_bob', amount: -80 },
      ]);
    });

    it('breaks equal-amount ties by created_at DESC and caps at 10 rows [edge case]', async () => {
      const heavy = await registerUser(app, prisma, 'rpt_heavy');
      const peerA = await registerUser(app, prisma, 'rpt_peer_a');
      const peerB = await registerUser(app, prisma, 'rpt_peer_b');
      await setBalance(prisma, heavy.id, '5000');

      const baseTime = new Date('2026-12-01T00:00:00.000Z').getTime();
      // Insert 12 transfers: 2 tied at 50 (peerB newer than peerA), plus 10 smaller amounts.
      for (let i = 1; i <= 10; i += 1) {
        await prisma.transaction.create({
          data: {
            type: 'TRANSFER',
            amount: String(i),
            fromUserId: heavy.id,
            toUserId: peerA.id,
            createdAt: new Date(baseTime + i * 1000),
          },
        });
      }
      await prisma.transaction.create({
        data: {
          type: 'TRANSFER',
          amount: '50',
          fromUserId: heavy.id,
          toUserId: peerA.id,
          createdAt: new Date(baseTime + 20_000),
        },
      });
      await prisma.transaction.create({
        data: {
          type: 'TRANSFER',
          amount: '50',
          fromUserId: peerB.id,
          toUserId: heavy.id,
          createdAt: new Date(baseTime + 30_000),
        },
      });

      const res = await http()
        .get('/top_transactions_per_user')
        .set('Authorization', `Bearer ${heavy.token}`)
        .expect(200);

      const body = res.body as Array<{ username: string; amount: number }>;
      expect(body).toHaveLength(10);
      expect(body[0]).toEqual({ username: 'rpt_peer_b', amount: 50 });
      expect(body[1]).toEqual({ username: 'rpt_peer_a', amount: -50 });
      expect(body[2]).toEqual({ username: 'rpt_peer_a', amount: -10 });
      expect(body[9]).toEqual({ username: 'rpt_peer_a', amount: -3 });
    });

    it('rejects unauthenticated requests with 401 [unhappy path]', async () => {
      await http().get('/top_transactions_per_user').expect(401);
      await http()
        .get('/top_transactions_per_user')
        .set('Authorization', 'Bearer invalid.jwt.token')
        .expect(401);
    });
  });

  describe('GET /top_users', () => {
    it('aggregates outbound transfers for USER accounts, includes zero-transfer users, excludes admin, and caps at 10 [happy path]', async () => {
      // Freshly clear prior users/transactions except seeded admin so rankings are exact.
      await prisma.transaction.deleteMany();
      await prisma.user.deleteMany({ where: { role: 'USER' } });

      const users = [];
      for (let i = 1; i <= 11; i += 1) {
        const suffix = String(i).padStart(2, '0');
        users.push(await registerUser(app, prisma, `rank_user_${suffix}`));
      }
      // rank_user_11 has 0 outbound transfers (like Stoplight user890)
      // Give rank_user_01 a large topup (must not count toward transacted_value)
      await http()
        .post('/topup')
        .set('Authorization', `Bearer ${users[0].token}`)
        .send({ amount: 9999 })
        .expect(204);

      // Give rank_user_02 and rank_user_03 tied outbound transfers of 150 each
      await setBalance(prisma, users[1].id, '500');
      await setBalance(prisma, users[2].id, '500');
      await http()
        .post('/transfer')
        .set('Authorization', `Bearer ${users[1].token}`)
        .send({ to_username: users[0].username, amount: 100 })
        .expect(204);
      await http()
        .post('/transfer')
        .set('Authorization', `Bearer ${users[1].token}`)
        .send({ to_username: users[0].username, amount: 50 })
        .expect(204);
      await http()
        .post('/transfer')
        .set('Authorization', `Bearer ${users[2].token}`)
        .send({ to_username: users[0].username, amount: 150 })
        .expect(204);

      // rank_user_04 sends 200.25 -> should be #1
      await setBalance(prisma, users[3].id, '500');
      await http()
        .post('/transfer')
        .set('Authorization', `Bearer ${users[3].token}`)
        .send({ to_username: users[10].username, amount: 200.25 })
        .expect(204);

      const res = await http()
        .get('/top_users')
        .set('Authorization', `Bearer ${users[0].token}`)
        .expect(200);

      const body = res.body as Array<{ username: string; transacted_value: number }>;
      expect(body).toHaveLength(10);
      expect(body.find((u) => u.username === 'it-admin')).toBeUndefined();
      expect(body[0]).toEqual({ username: 'rank_user_04', transacted_value: 200.25 });
      // Tie-breaker: username ASC
      expect(body[1]).toEqual({ username: 'rank_user_02', transacted_value: 150 });
      expect(body[2]).toEqual({ username: 'rank_user_03', transacted_value: 150 });
      // Zero-transfer users included, ordered by username ASC; rank_user_11 drops off at #11
      expect(body[3]).toEqual({ username: 'rank_user_01', transacted_value: 0 });
      expect(body[9]).toEqual({ username: 'rank_user_10', transacted_value: 0 });
    });

    it('rejects unauthenticated requests with 401 [unhappy path]', async () => {
      await http().get('/top_users').expect(401);
    });
  });
});
