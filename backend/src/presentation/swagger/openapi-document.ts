import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { OpenAPIObject } from '@nestjs/swagger';
import { parse } from 'yaml';

/**
 * Places where the hand-written contract docs/openapi.yaml can live. The file is the single
 * source of truth for the API contract, so Swagger UI serves it as-is instead of generating
 * a second spec from decorators.
 */
export function defaultOpenApiCandidates(env: NodeJS.ProcessEnv = process.env): string[] {
  return [
    env.OPENAPI_PATH,
    resolve(process.cwd(), '../docs/openapi.yaml'), // running from backend/
    resolve(process.cwd(), 'docs/openapi.yaml'), // running from the repo root or a container
    join(__dirname, '../../../../docs/openapi.yaml'), // src/ or dist/ presentation/swagger
  ].filter(
    (candidate): candidate is string => typeof candidate === 'string' && candidate.length > 0,
  );
}

export function loadOpenApiDocument(
  candidates: string[] = defaultOpenApiCandidates(),
): OpenAPIObject {
  const path = candidates.find((candidate) => existsSync(candidate));
  if (!path) {
    throw new Error(`docs/openapi.yaml not found. Looked in: ${candidates.join(', ')}`);
  }
  const document = parse(readFileSync(path, 'utf8')) as OpenAPIObject;
  if (!document?.openapi || !document.paths) {
    throw new Error(`${path} is not a valid OpenAPI document`);
  }
  return document;
}
