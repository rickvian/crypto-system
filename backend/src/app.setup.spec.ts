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
    it('accepts a valid body and transforms it into the DTO class', async () => {
      const res = await request(app.getHttpServer())
        .post('/echo')
        .send({ name: 'alice', amount: 10 })
        .expect(201);
      expect(res.body).toEqual({ isDto: true, body: { name: 'alice', amount: 10 } });
    });

    it('rejects unknown properties with 400 (forbidNonWhitelisted)', async () => {
      const res = await request(app.getHttpServer())
        .post('/echo')
        .send({ name: 'alice', amount: 10, role: 'ADMIN' })
        .expect(400);
      expect(res.body.message).toEqual(['property role should not exist']);
    });

    it('rejects invalid values with 400', async () => {
      const res = await request(app.getHttpServer())
        .post('/echo')
        .send({ name: 'alice', amount: -5 })
        .expect(400);
      expect(res.body.message).toEqual(['amount must be a positive number']);
    });

    it('rejects a missing body field with 400', async () => {
      await request(app.getHttpServer()).post('/echo').send({ amount: 1 }).expect(400);
    });
  });

  describe('CORS', () => {
    it('allows a configured dashboard origin', async () => {
      const res = await request(app.getHttpServer())
        .options('/echo')
        .set('Origin', 'https://dashboard.example.com')
        .set('Access-Control-Request-Method', 'POST')
        .set('Access-Control-Request-Headers', 'Authorization, Content-Type');
      expect(res.status).toBe(204);
      expect(res.headers['access-control-allow-origin']).toBe('https://dashboard.example.com');
      expect(res.headers['access-control-allow-headers']).toBe('Content-Type,Authorization');
    });

    it('does not allow an unknown origin', async () => {
      const res = await request(app.getHttpServer())
        .options('/echo')
        .set('Origin', 'https://evil.example.com')
        .set('Access-Control-Request-Method', 'POST');
      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    });
  });

  describe('parseCorsOrigins', () => {
    it('splits, trims, and drops empty entries', () => {
      expect(parseCorsOrigins(' http://a.test , ,http://b.test ')).toEqual([
        'http://a.test',
        'http://b.test',
      ]);
    });
  });
});
