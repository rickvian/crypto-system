import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DATABASE_HEALTH_PROBE } from '../../application/ports/database-health-probe.port';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  let app: INestApplication;
  const healthProbe = { isHealthy: jest.fn<Promise<boolean>, []>() };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: DATABASE_HEALTH_PROBE, useValue: healthProbe }],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health returns 200 when the database is reachable [happy path]', async () => {
    healthProbe.isHealthy.mockResolvedValueOnce(true);
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', database: 'up' });
  });

  it('GET /health returns 503 when the database is unreachable [unhappy path]', async () => {
    healthProbe.isHealthy.mockResolvedValueOnce(false);
    const res = await request(app.getHttpServer()).get('/health').expect(503);
    expect(res.body).toEqual({
      statusCode: 503,
      message: 'Database unavailable',
      error: 'Service Unavailable',
    });
  });

  it('GET /health recovers to 200 after an earlier 503 [edge case]', async () => {
    healthProbe.isHealthy.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    await request(app.getHttpServer()).get('/health').expect(503);
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', database: 'up' });
  });
});
