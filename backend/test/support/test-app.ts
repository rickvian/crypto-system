import { INestApplication, Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';

/**
 * Boots the real AppModule (real Prisma, bcrypt, JWT) with the same global pipe, filter, and CORS
 * setup as main.ts. extraControllers lets a test mount a probe route, such as an admin-only handler.
 */
export async function createTestApp(extraControllers: Type[] = []): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
    controllers: extraControllers,
  }).compile();
  const app = moduleRef.createNestApplication({ logger: false });
  configureApp(app, { corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173' });
  await app.init();
  return app;
}
