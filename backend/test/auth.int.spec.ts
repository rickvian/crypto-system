import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { decodeJwt, signRaw, unsignedToken } from './support/jwt-helpers';
import { createTestApp } from './support/test-app';
import { createTestDatabase, dropTestDatabase } from './support/test-database';

const ADMIN = { username: 'it-admin', password: 'it-admin-password' };
const UNAUTHORIZED = { statusCode: 401, message: 'Unauthorized', error: 'Unauthorized' };
const INVALID_CREDENTIALS = {
  statusCode: 401,
  message: 'Invalid username or password',
  error: 'Unauthorized',
};

describe('Auth endpoints (real PostgreSQL)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let userToken: string;
  let userId: string;

  beforeAll(async () => {
    prisma = await createTestDatabase();
    app = await createTestApp();
    const res = await request(app.getHttpServer())
      .post('/user')
      .send({ username: 'paula', password: 'paula-password' })
      .expect(201);
    userToken = res.body.token;
    userId = decodeJwt(userToken).sub as string;
    await request(app.getHttpServer()).post('/user').send({ username: 'nopass' }).expect(201);
  });

  afterAll(async () => {
    await app?.close();
    await dropTestDatabase(prisma);
  });

  const login = (body: object) => request(app.getHttpServer()).post('/auth/login').send(body);
  const me = (authorization?: string) => {
    const req = request(app.getHttpServer()).get('/auth/me');
    return authorization === undefined ? req : req.set('Authorization', authorization);
  };

  describe('GET /health', () => {
    it('returns 200 when the API and database are reachable [happy path]', async () => {
      const res = await request(app.getHttpServer()).get('/health').expect(200);
      expect(res.body).toMatchObject({ status: 'ok' });
    });
  });

  describe('POST /auth/login', () => {
    it('logs in the seeded admin and returns 200 { token, user } with role ADMIN [happy path]', async () => {
      const res = await login(ADMIN).expect(200);
      const admin = await prisma.user.findUniqueOrThrow({ where: { username: ADMIN.username } });
      expect(res.body.user).toEqual({ id: admin.id, username: ADMIN.username, role: 'ADMIN' });
      expect(decodeJwt(res.body.token)).toMatchObject({ sub: admin.id, role: 'ADMIN' });
    });

    it('logs in a user registered with a password and returns role USER [happy path]', async () => {
      const res = await login({ username: 'paula', password: 'paula-password' }).expect(200);
      expect(res.body.user).toEqual({ id: userId, username: 'paula', role: 'USER' });
      await me(`Bearer ${res.body.token}`).expect(200);
    });

    it('rejects a wrong password with 401 [unhappy path]', async () => {
      const res = await login({ username: 'paula', password: 'wrong-password' }).expect(401);
      expect(res.body).toEqual(INVALID_CREDENTIALS);
    });

    it('rejects an unknown user with the same 401 body [unhappy path]', async () => {
      const res = await login({ username: 'ghost', password: 'whatever1' }).expect(401);
      expect(res.body).toEqual(INVALID_CREDENTIALS);
    });

    it('rejects a user registered without a password with 401 [unhappy path]', async () => {
      const res = await login({ username: 'nopass', password: 'anything1' }).expect(401);
      expect(res.body).toEqual(INVALID_CREDENTIALS);
    });

    it('rejects a password over 72 bytes whose first 72 bytes match with 401 [edge case]', async () => {
      await prisma.user.update({
        where: { username: 'paula' },
        data: { passwordHash: (await import('bcrypt')).hashSync('p'.repeat(72), 4) },
      });
      await login({ username: 'paula', password: 'p'.repeat(72) }).expect(200);
      await login({ username: 'paula', password: 'p'.repeat(73) }).expect(401);
      await prisma.user.update({
        where: { username: 'paula' },
        data: { passwordHash: (await import('bcrypt')).hashSync('paula-password', 4) },
      });
    });

    it.each([
      ['a missing password', { username: 'paula' }],
      ['a missing username', { password: 'paula-password' }],
      ['an empty body', {}],
      ['an empty password', { username: 'paula', password: '' }],
      ['an unknown extra field', { ...ADMIN, remember: true }],
    ])('rejects %s with 400 [unhappy path]', async (_label, body) => {
      const res = await login(body).expect(400);
      expect(res.body).toMatchObject({ statusCode: 400, error: 'Bad Request' });
    });
  });

  describe('GET /auth/me', () => {
    it('returns 200 { id, username, role } for Authorization: Bearer <token> [happy path]', async () => {
      const res = await me(`Bearer ${userToken}`).expect(200);
      expect(res.body).toEqual({ id: userId, username: 'paula', role: 'USER' });
    });

    it('returns 200 for a raw scheme-less Authorization: <token> [happy path]', async () => {
      const res = await me(userToken).expect(200);
      expect(res.body.id).toBe(userId);
    });

    it('accepts a lowercase bearer scheme [edge case]', async () => {
      await me(`bearer ${userToken}`).expect(200);
    });

    it.each([
      ['a missing header', undefined],
      ['Basic with a valid JWT', 'Basic TOKEN'],
      ['Token with a valid JWT', 'Token TOKEN'],
      ['an empty Bearer', 'Bearer '],
      ['a malformed token', 'Bearer not-a-jwt'],
    ])('rejects %s with 401 [unhappy path]', async (_label, header) => {
      const res = await me(header?.replace('TOKEN', userToken)).expect(401);
      expect(res.body).toEqual(UNAUTHORIZED);
    });

    it('rejects a tampered token (role changed, signature kept) with 401 [unhappy path]', async () => {
      const [header, , signature] = userToken.split('.');
      const forged = Buffer.from(
        JSON.stringify({ ...decodeJwt(userToken), role: 'ADMIN' }),
      ).toString('base64url');
      await me(`Bearer ${header}.${forged}.${signature}`).expect(401);
    });

    it('rejects tokens signed with HS512 or alg none [unhappy path]', async () => {
      const claims = { sub: userId, username: 'paula', role: 'USER' };
      await me(`Bearer ${signRaw(claims, 'HS512')}`).expect(401);
      await me(`Bearer ${unsignedToken(claims)}`).expect(401);
      await me(unsignedToken(claims)).expect(401);
    });

    it('rejects an expired token with 401 [edge case]', async () => {
      const past = Math.floor(Date.now() / 1000) - 60;
      const expired = signRaw({
        sub: userId,
        username: 'paula',
        role: 'USER',
        iat: past - 60,
        exp: past,
      });
      await me(`Bearer ${expired}`).expect(401);
    });

    it('rejects a token signed with a different secret [unhappy path]', async () => {
      const { JwtService } = await import('@nestjs/jwt');
      const other = new JwtService({ secret: 'another-secret-that-is-also-32-characters!' }).sign({
        sub: userId,
      });
      await me(`Bearer ${other}`).expect(401);
    });

    it('rejects a valid token whose user was deleted with 401, never 500 [edge case]', async () => {
      const res = await request(app.getHttpServer())
        .post('/user')
        .send({ username: 'temp' })
        .expect(201);
      await me(`Bearer ${res.body.token}`).expect(200);
      await prisma.user.delete({ where: { username: 'temp' } });
      const after = await me(`Bearer ${res.body.token}`).expect(401);
      expect(after.body).toEqual(UNAUTHORIZED);
    });

    it('rejects a validly signed token whose sub is not a UUID with 401 [edge case]', async () => {
      await me(`Bearer ${signRaw({ sub: 'not-a-uuid', username: 'x', role: 'ADMIN' })}`).expect(
        401,
      );
    });
  });
});
