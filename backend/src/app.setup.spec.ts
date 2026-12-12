import { Body, Controller, INestApplication, Post } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { IsNumber, IsPositive, IsString } from 'class-validator';
import request from 'supertest';
import { configureApp, parseCorsOrigins } from './app.setup';

class EchoDto {
  @IsString()
  name!: string;

  @IsNumber()
  @IsPositive()
  amount!: number;
}

@Controller('echo')
class EchoController {
  @Post()
  echo(@Body() body: EchoDto): { isDto: boolean; body: EchoDto } {
    return { isDto: body instanceof EchoDto, body };
  }
}

describe('configureApp', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ controllers: [EchoController] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app, { corsOrigin: 'http://localhost:5173, https://dashboard.example.com' });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('global ValidationPipe', () => {
    it('accepts a valid body and transforms it into the DTO class [happy path]', async () => {
      const res = await request(app.getHttpServer())
        .post('/echo')
        .send({ name: 'alice', amount: 10 })
        .expect(201);
      expect(res.body).toEqual({ isDto: true, body: { name: 'alice', amount: 10 } });
    });

    it('rejects unknown properties with 400 (forbidNonWhitelisted) [unhappy path]', async () => {
      const res = await request(app.getHttpServer())
        .post('/echo')
        .send({ name: 'alice', amount: 10, role: 'ADMIN' })
        .expect(400);
      expect(res.body.message).toEqual(['property role should not exist']);
    });

    it('rejects invalid values with 400 [unhappy path]', async () => {
      const res = await request(app.getHttpServer())
        .post('/echo')
        .send({ name: 'alice', amount: -5 })
        .expect(400);
      expect(res.body.message).toEqual(['amount must be a positive number']);
    });

    it('rejects a missing body field with 400 [unhappy path]', async () => {
      await request(app.getHttpServer()).post('/echo').send({ amount: 1 }).expect(400);
    });
  });

  describe('CORS', () => {
    it('allows a configured dashboard origin [happy path]', async () => {
      const res = await request(app.getHttpServer())
        .options('/echo')
        .set('Origin', 'https://dashboard.example.com')
        .set('Access-Control-Request-Method', 'POST')
        .set('Access-Control-Request-Headers', 'Authorization, Content-Type');
      expect(res.status).toBe(204);
      expect(res.headers['access-control-allow-origin']).toBe('https://dashboard.example.com');
      expect(res.headers['access-control-allow-headers']).toBe('Content-Type,Authorization');
    });

    it('does not allow an unknown origin [unhappy path]', async () => {
      const res = await request(app.getHttpServer())
        .options('/echo')
        .set('Origin', 'https://evil.example.com')
        .set('Access-Control-Request-Method', 'POST');
      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    });
  });

  describe('Swagger UI', () => {
    it('serves Swagger UI at /api/docs [happy path]', async () => {
      const res = await request(app.getHttpServer()).get('/api/docs').redirects(1).expect(200);
      expect(res.text).toContain('swagger-ui');
    });

    it('serves the docs/openapi.yaml contract as JSON at /api/docs-json [happy path]', async () => {
      const res = await request(app.getHttpServer()).get('/api/docs-json').expect(200);
      expect(res.body.info.title).toBe('Insignia Crypto Wallet API');
      expect(res.body.components.securitySchemes.BearerAuth).toMatchObject({
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      });
    });
  });

  describe('parseCorsOrigins', () => {
    it('splits, trims, and drops empty entries [edge case]', () => {
      expect(parseCorsOrigins(' http://a.test , ,http://b.test ')).toEqual([
        'http://a.test',
        'http://b.test',
      ]);
    });
  });
});
