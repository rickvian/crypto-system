import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadOpenApiDocument } from './openapi-document';

describe('loadOpenApiDocument', () => {
  it('loads the repository contract docs/openapi.yaml [happy path]', () => {
    const document = loadOpenApiDocument();
    expect(document.info.title).toBe('Insignia Crypto Wallet API');
    expect(Object.keys(document.paths)).toEqual(
      expect.arrayContaining([
        '/user',
        '/balance',
        '/topup',
        '/transfer',
        '/top_transactions_per_user',
        '/top_users',
      ]),
    );
  });

  it('uses the first candidate that exists [edge case]', () => {
    const dir = mkdtempSync(join(tmpdir(), 'openapi-'));
    const file = join(dir, 'openapi.yaml');
    writeFileSync(file, 'openapi: 3.0.3\ninfo: { title: Temp, version: "1" }\npaths: {}\n');
    expect(loadOpenApiDocument([join(dir, 'missing.yaml'), file]).info.title).toBe('Temp');
  });

  it('throws a clear error when no candidate exists [unhappy path]', () => {
    expect(() => loadOpenApiDocument(['/nowhere/openapi.yaml'])).toThrow(
      'docs/openapi.yaml not found',
    );
  });

  it('throws when the file is not an OpenAPI document [unhappy path]', () => {
    const dir = mkdtempSync(join(tmpdir(), 'openapi-'));
    const file = join(dir, 'openapi.yaml');
    writeFileSync(file, 'hello: world\n');
    expect(() => loadOpenApiDocument([file])).toThrow('is not a valid OpenAPI document');
  });
});
