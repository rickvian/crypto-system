import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { signRaw } from './support/jwt-helpers';
import { createTestApp } from './support/test-app';
import { createTestDatabase, dropTestDatabase } from './support/test-database';
import { registerUser } from './support/wallet-helpers';

describe('GET /balance (real PostgreSQL)', () => {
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

  const http = () => request(app.getHttpServer());
  const getBalance = (authorization?: string) => {
    const req = http().get('/balance');
    return authorization ? req.set('Authorization', authorization) : req;
  };

  it('returns 200 { balance: 0 } for a new user [happy path]', async () => {
    const alice = await registerUser(app, prisma, 'alice');
    const res = await getBalance(`Bearer ${alice.token}`).expect(200);
    expect(res.body).toEqual({ balance: 0 });
  });

  it('reflects a topup and then a transfer as a JSON number [happy path]', async () => {
    const bob = await registerUser(app, prisma, 'bob');
    const carol = await registerUser(app, prisma, 'carol');
    await http()
      .post('/topup')
      .set('Authorization', `Bearer ${bob.token}`)
      .send({ amount: 100.5 })
      .expect(204);
    let res = await getBalance(`Bearer ${bob.token}`).expect(200);
    expect(res.body).toEqual({ balance: 100.5 });

    await http()
      .post('/transfer')
      .set('Authorization', `Bearer ${bob.token}`)
      .send({ to_username: 'carol', amount: 0.5 })
      .expect(204);
    res = await getBalance(`Bearer ${bob.token}`).expect(200);
    expect(res.body).toEqual({ balance: 100 });
    expect(typeof res.body.balance).toBe('number');
    res = await getBalance(`Bearer ${carol.token}`).expect(200);
    expect(res.body).toEqual({ balance: 0.5 });
  });

  it('returns exact sums without float drift (0.1 + 0.2 = 0.3) [edge case]', async () => {
    const dave = await registerUser(app, prisma, 'dave');
    for (const amount of [0.1, 0.2]) {
      await http()
        .post('/topup')
        .set('Authorization', `Bearer ${dave.token}`)
        .send({ amount })
        .expect(204);
    }
    const res = await getBalance(`Bearer ${dave.token}`).expect(200);
    expect(res.body).toEqual({ balance: 0.3 });
  });

  it('accepts a raw scheme-less token [happy path]', async () => {
    const erin = await registerUser(app, prisma, 'erin');
    await getBalance(erin.token).expect(200, { balance: 0 });
  });

  it.each([
    ['a missing header', undefined],
    ['a malformed token', 'Bearer not-a-jwt'],
    ['a Basic scheme', 'Basic abc.def.ghi'],
  ])('rejects %s with 401 [unhappy path]', async (_label, authorization) => {
    const res = await getBalance(authorization).expect(401);
    expect(res.body).toEqual({ statusCode: 401, message: 'Unauthorized', error: 'Unauthorized' });
  });

  it('rejects a token signed with another secret with 401 [unhappy path]', async () => {
    const frank = await registerUser(app, prisma, 'frank');
    const [header, payload] = frank.token.split('.');
    await getBalance(`Bearer ${header}.${payload}.invalidsignature`).expect(401);
  });

  it('rejects an expired token with 401 [edge case]', async () => {
    const gina = await registerUser(app, prisma, 'gina');
    const expired = signRaw({ sub: gina.id, username: 'gina', role: 'USER', exp: 1 });
    await getBalance(`Bearer ${expired}`).expect(401);
  });

  it('rejects a valid token whose user was deleted with 401, never 500 [edge case]', async () => {
    const temp = await registerUser(app, prisma, 'temp');
    await prisma.user.delete({ where: { id: temp.id } });
    await getBalance(`Bearer ${temp.token}`).expect(401);
  });
});
