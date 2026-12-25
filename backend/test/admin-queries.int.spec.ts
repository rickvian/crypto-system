import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { Server } from 'node:http';
import request from 'supertest';
import { createTestApp } from './support/test-app';
import { createTestDatabase, dropTestDatabase } from './support/test-database';
import { registerUser } from './support/wallet-helpers';

describe('Phase 4 admin query endpoints (real PostgreSQL)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let adminToken: string;
  let userToken: string;

  beforeAll(async () => {
    prisma = await createTestDatabase();
    app = await createTestApp();

    const loginRes = await request(app.getHttpServer() as Server)
      .post('/auth/login')
      .send({ username: 'it-admin', password: 'it-admin-password' })
      .expect(200);
    adminToken = (loginRes.body as { token: string }).token;
  });

  afterAll(async () => {
    await app?.close();
    await dropTestDatabase(prisma);
  });

  const http = () => request(app.getHttpServer() as Server);

  describe('Empty database edge cases', () => {
    it('GET /admin/transactions returns empty data and totalPages 0 [edge case]', async () => {
      const res = await http()
        .get('/admin/transactions')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body).toEqual({
        data: [],
        meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
      });
    });

    it('GET /admin/analytics/summary returns zeroed totals and zero-filled dailyVolume [edge case]', async () => {
      const res = await http()
        .get('/admin/analytics/summary?days=5')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      const body = res.body as {
        totals: {
          users: number;
          transactions: number;
          topupVolume: number;
          transferVolume: number;
        };
        dailyVolume: Array<{
          date: string;
          topupVolume: number;
          transferVolume: number;
          count: number;
        }>;
        typeBreakdown: Array<{ type: string; count: number; volume: number }>;
        topUsers?: unknown;
      };

      expect(body.topUsers).toBeUndefined();
      expect(body.totals).toEqual({
        users: 0,
        transactions: 0,
        topupVolume: 0,
        transferVolume: 0,
      });
      expect(body.dailyVolume).toHaveLength(5);
      for (const entry of body.dailyVolume) {
        expect(entry.topupVolume).toBe(0);
        expect(entry.transferVolume).toBe(0);
        expect(entry.count).toBe(0);
      }
      expect(body.typeBreakdown).toEqual([
        { type: 'TOPUP', count: 0, volume: 0 },
        { type: 'TRANSFER', count: 0, volume: 0 },
      ]);
    });
  });

  describe('Populated ledger queries and auth guards', () => {
    let todayUtc: string;
    let yesterdayUtc: string;

    beforeAll(async () => {
      const alice = await registerUser(app, prisma, 'adm_alice');
      const bob = await registerUser(app, prisma, 'adm_bob');
      const charlie = await registerUser(app, prisma, 'adm_charlie');
      userToken = alice.token;

      const now = new Date();
      const todayStart = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 12, 0, 0),
      );
      const yesterdayStart = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1, 12, 0, 0),
      );
      const tenDaysAgo = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 10, 12, 0, 0),
      );

      todayUtc = todayStart.toISOString().slice(0, 10);
      yesterdayUtc = yesterdayStart.toISOString().slice(0, 10);

      await prisma.transaction.createMany({
        data: [
          {
            type: 'TOPUP',
            amount: '500',
            fromUserId: null,
            toUserId: alice.id,
            createdAt: tenDaysAgo,
          },
          {
            type: 'TOPUP',
            amount: '200.5',
            fromUserId: null,
            toUserId: bob.id,
            createdAt: yesterdayStart,
          },
          {
            type: 'TRANSFER',
            amount: '75.25',
            fromUserId: alice.id,
            toUserId: bob.id,
            createdAt: yesterdayStart,
          },
          {
            type: 'TRANSFER',
            amount: '120',
            fromUserId: bob.id,
            toUserId: charlie.id,
            createdAt: todayStart,
          },
        ],
      });
    });

    it('GET /admin/transactions returns paginated transactions with default sorting [happy path]', async () => {
      const res = await http()
        .get('/admin/transactions?page=1&limit=2')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      const body = res.body as {
        data: Array<{
          id: string;
          type: string;
          amount: number;
          fromUsername: string | null;
          toUsername: string;
          createdAt: string;
        }>;
        meta: { page: number; limit: number; total: number; totalPages: number };
      };

      expect(body.meta).toEqual({ page: 1, limit: 2, total: 4, totalPages: 2 });
      expect(body.data).toHaveLength(2);
      expect(body.data[0]).toMatchObject({
        type: 'TRANSFER',
        amount: 120,
        fromUsername: 'adm_bob',
        toUsername: 'adm_charlie',
      });
    });

    it('GET /admin/transactions filters by search, type, date range, and sorts by amount [happy path]', async () => {
      const searchRes = await http()
        .get('/admin/transactions?search=CHARLIE')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(searchRes.body.meta.total).toBe(1);
      expect(searchRes.body.data[0].toUsername).toBe('adm_charlie');

      const typeRes = await http()
        .get('/admin/transactions?type=TOPUP&sortBy=amount&sortOrder=asc')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      const typeBody = typeRes.body as {
        data: Array<{ amount: number; fromUsername: string | null }>;
      };
      expect(typeBody.data.map((r) => r.amount)).toEqual([200.5, 500]);
      expect(typeBody.data[0].fromUsername).toBeNull();

      const dateRes = await http()
        .get(`/admin/transactions?fromDate=${yesterdayUtc}&toDate=${yesterdayUtc}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(dateRes.body.meta.total).toBe(2);
    });

    it('GET /admin/transactions rejects invalid query params with 400 [unhappy path]', async () => {
      const invalidQueries = [
        'page=0',
        'limit=101',
        'type=INVALID',
        'sortBy=id',
        'sortOrder=sideways',
        'fromDate=2026-02-30',
        'fromDate=2026-12-20&toDate=2026-12-10',
        'unknownParam=1',
        'page=922337203685477600',
      ];
      for (const qs of invalidQueries) {
        await http()
          .get(`/admin/transactions?${qs}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(400);
      }
    });

    it('GET /admin/analytics/summary returns accurate totals, zero-filled dailyVolume, and typeBreakdown [happy path]', async () => {
      const res = await http()
        .get('/admin/analytics/summary?days=3')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      const body = res.body as {
        totals: {
          users: number;
          transactions: number;
          topupVolume: number;
          transferVolume: number;
        };
        dailyVolume: Array<{
          date: string;
          topupVolume: number;
          transferVolume: number;
          count: number;
        }>;
        typeBreakdown: Array<{ type: string; count: number; volume: number }>;
      };

      expect(body.totals).toEqual({
        users: 3,
        transactions: 4,
        topupVolume: 700.5,
        transferVolume: 195.25,
      });

      expect(body.dailyVolume).toHaveLength(3);
      // Day 0 (2 days ago): zero-filled
      expect(body.dailyVolume[0]).toMatchObject({ topupVolume: 0, transferVolume: 0, count: 0 });
      // Day 1 (yesterday): 1 topup (200.5) + 1 transfer (75.25)
      expect(body.dailyVolume[1]).toEqual({
        date: yesterdayUtc,
        topupVolume: 200.5,
        transferVolume: 75.25,
        count: 2,
      });
      // Day 2 (today): 1 transfer (120)
      expect(body.dailyVolume[2]).toEqual({
        date: todayUtc,
        topupVolume: 0,
        transferVolume: 120,
        count: 1,
      });

      expect(body.typeBreakdown).toEqual([
        { type: 'TOPUP', count: 2, volume: 700.5 },
        { type: 'TRANSFER', count: 2, volume: 195.25 },
      ]);
    });

    it('GET /admin/analytics/summary rejects invalid days with 400 [unhappy path]', async () => {
      for (const qs of ['days=0', 'days=366', 'days=abc', 'extra=1']) {
        await http()
          .get(`/admin/analytics/summary?${qs}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(400);
      }
    });

    it('enforces 401 for unauthenticated and 403 for USER role on both admin endpoints [unhappy path]', async () => {
      await http().get('/admin/transactions').expect(401);
      await http().get('/admin/analytics/summary').expect(401);

      await http()
        .get('/admin/transactions')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(403);
      await http()
        .get('/admin/analytics/summary')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(403);
    });
  });
});
