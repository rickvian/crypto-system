import { INestApplication, ValidationPipe } from '@nestjs/common';

export interface AppSetupOptions {
  /** Comma-separated list of allowed dashboard origins (CORS_ORIGIN). */
  corsOrigin: string;
}

/**
 * Global ValidationPipe (docs/TDD.md 7.5.5):
 * - whitelist strips properties without validation decorators,
 * - forbidNonWhitelisted turns unknown properties into 400 instead of silently dropping them,
 * - transform converts payloads into DTO instances (and query strings into numbers).
 */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
}

export function parseCorsOrigins(corsOrigin: string): string[] {
  return corsOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

/**
 * Applies cross-cutting HTTP setup. Shared by main.ts and the tests so both run the same pipeline.
 */
export function configureApp(app: INestApplication, options: AppSetupOptions): void {
  app.useGlobalPipes(createValidationPipe());
  app.enableCors({
    origin: parseCorsOrigins(options.corsOrigin),
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });
  app.enableShutdownHooks();
}
