import { Controller, Get, INestApplication, UseGuards } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { Role } from '../src/domain/entities/user.entity';
import { Roles } from '../src/presentation/decorators/roles.decorator';
import { JwtAuthGuard } from '../src/presentation/guards/jwt-auth.guard';
import { RolesGuard } from '../src/presentation/guards/roles.guard';
import { createTestApp } from './support/test-app';
import { createTestDatabase, dropTestDatabase } from './support/test-database';

/** Test-only admin route. Real admin endpoints arrive in Phase 4 with the same guard stack. */
@Controller('__test__/admin-probe')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
class AdminProbeController {
  @Get()
  probe(): { ok: true } {
    return { ok: true };
  }
}

describe('JwtAuthGuard + RolesGuard with @Roles(ADMIN) (real PostgreSQL)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = await createTestDatabase();
    app = await createTestApp([AdminProbeController]);
  });

  afterAll(async () => {
    await app?.close();
    await dropTestDatabase(prisma);
  });

  const probe = (token?: string) => {
    const req = request(app.getHttpServer()).get('/__test__/admin-probe');
    return token ? req.set('Authorization', `Bearer ${token}`) : req;
  };

  it('allows the seeded ADMIN with 200 [happy path]', async () => {
    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'it-admin', password: 'it-admin-password' })
      .expect(200);
    await probe(login.body.token).expect(200, { ok: true });
  });

  it('rejects a USER with 403 [unhappy path]', async () => {
    const reg = await request(app.getHttpServer())
      .post('/user')
      .send({ username: 'regular' })
      .expect(201);
    const res = await probe(reg.body.token).expect(403);
    expect(res.body).toEqual({
      statusCode: 403,
      message: 'Forbidden resource',
      error: 'Forbidden',
    });
  });

  it('rejects an unauthenticated request with 401 before the role check [unhappy path]', async () => {
    const res = await probe().expect(401);
    expect(res.body).toEqual({ statusCode: 401, message: 'Unauthorized', error: 'Unauthorized' });
  });

  it('reads the role from the database row, so promotion and demotion apply to existing tokens [edge case]', async () => {
    const reg = await request(app.getHttpServer())
      .post('/user')
      .send({ username: 'promoted' })
      .expect(201);
    await prisma.user.update({ where: { username: 'promoted' }, data: { role: 'ADMIN' } });
    // The USER-role token now belongs to an ADMIN row: the guard trusts the row, not the claim.
    await probe(reg.body.token).expect(200);
    await prisma.user.update({ where: { username: 'promoted' }, data: { role: 'USER' } });
    await probe(reg.body.token).expect(403);
  });
});
