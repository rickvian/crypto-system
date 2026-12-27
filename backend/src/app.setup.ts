import { INestApplication, ValidationPipe } from '@nestjs/common';
import { OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import { DomainExceptionFilter } from './presentation/filters/domain-exception.filter';
import { loadOpenApiDocument } from './presentation/swagger/openapi-document';

/** Swagger UI path (docs/TDD.md 7.2.2). The raw JSON contract is served at /api/docs-json. */
export const SWAGGER_PATH = 'api/docs';

export interface AppSetupOptions {
  /** Comma-separated list of allowed dashboard origins (CORS_ORIGIN). */
  corsOrigin: string;
  /** Contract served by Swagger UI. Defaults to docs/openapi.yaml. */
  openApiDocument?: OpenAPIObject;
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
  app.useGlobalFilters(new DomainExceptionFilter());
  app.enableCors({
    origin: parseCorsOrigins(options.corsOrigin),
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });
  SwaggerModule.setup(SWAGGER_PATH, app, options.openApiDocument ?? loadOpenApiDocument());
  app.enableShutdownHooks();
}
