import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { decodeJwt } from './support/jwt-helpers';
import { createTestApp } from './support/test-app';
import { createTestDatabase, dropTestDatabase } from './support/test-database';

describe('POST /user (real PostgreSQL)', () => {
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

  const post = (body: object) => request(app.getHttpServer()).post('/user').send(body);

  it('registers a username-only user and returns 201 { token } [happy path]', async () => {
    const res = await post({ username: 'alice' }).expect(201);
    expect(Object.keys(res.body)).toEqual(['token']);

    const row = await prisma.user.findUniqueOrThrow({ where: { username: 'alice' } });
    expect(row.role).toBe('USER');
    expect(row.balance.toString()).toBe('0');
    expect(row.passwordHash).toBeNull();
    expect(decodeJwt(res.body.token)).toMatchObject({
      sub: row.id,
      username: 'alice',
      role: 'USER',
    });
  });

  it('registers a user with a password stored only as a bcrypt hash [happy path]', async () => {
    const res = await post({ username: 'bob', password: 'correct-horse-battery' }).expect(201);
    expect(typeof res.body.token).toBe('string');

    const row = await prisma.user.findUniqueOrThrow({ where: { username: 'bob' } });
    expect(row.passwordHash).not.toBe('correct-horse-battery');
    await expect(bcrypt.compare('correct-horse-battery', row.passwordHash ?? '')).resolves.toBe(
      true,
    );
  });

  it('trims surrounding whitespace from the username [edge case]', async () => {
    await post({ username: '  carol  ' }).expect(201);
    await expect(prisma.user.count({ where: { username: 'carol' } })).resolves.toBe(1);
  });

  it('rejects a duplicate username with 409, including after trimming [unhappy path]', async () => {
    await post({ username: 'dave' }).expect(201);
    const res = await post({ username: ' dave ' }).expect(409);
    expect(res.body).toEqual({
      statusCode: 409,
      message: 'Username already exists',
      error: 'Conflict',
    });
  });

  it('resolves two concurrent registrations of one username as one 201 and one 409 [edge case]', async () => {
    const statuses = (await Promise.all([post({ username: 'erin' }), post({ username: 'erin' })]))
      .map((res) => res.status)
      .sort();
    expect(statuses).toEqual([201, 409]);
    await expect(prisma.user.count({ where: { username: 'erin' } })).resolves.toBe(1);
  });

  it.each([
    ['a missing username', {}],
    ['an empty username', { username: '' }],
    ['a whitespace-only username', { username: '   ' }],
    ['a non-string username', { username: 123 }],
    ['a 65-character username', { username: 'u'.repeat(65) }],
  ])('rejects %s with 400 [unhappy path]', async (_label, body) => {
    const res = await post(body).expect(400);
    expect(res.body).toMatchObject({ statusCode: 400, error: 'Bad Request' });
  });

  it('accepts a 64-character username [edge case]', async () => {
    await post({ username: 'x'.repeat(64) }).expect(201);
  });

  it('accepts a 72-byte UTF-8 password and rejects a 73-byte one with 400 [edge case]', async () => {
    await post({ username: 'frank', password: 'é'.repeat(36) }).expect(201);
    const res = await post({ username: 'grace', password: 'é'.repeat(36) + 'a' }).expect(400);
    expect(res.body.message).toEqual(['password must be at most 72 UTF-8 bytes']);
    await expect(prisma.user.count({ where: { username: 'grace' } })).resolves.toBe(0);
  });

  it('rejects a short or null password with 400 [unhappy path]', async () => {
    await post({ username: 'heidi', password: 'short' }).expect(400);
    await post({ username: 'heidi', password: null }).expect(400);
  });

  it('rejects an unknown extra field with 400 [unhappy path]', async () => {
    const res = await post({ username: 'ivan', role: 'ADMIN' }).expect(400);
    expect(res.body.message).toEqual(['property role should not exist']);
    await expect(prisma.user.count({ where: { username: 'ivan' } })).resolves.toBe(0);
  });
});
