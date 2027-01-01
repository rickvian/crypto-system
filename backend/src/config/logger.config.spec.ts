import type { Options } from 'pino-http';
import { buildLoggerModuleParams } from './logger.config';

function pinoOptions(nodeEnv: 'development' | 'test' | 'production'): Options {
  return buildLoggerModuleParams(nodeEnv).pinoHttp as Options;
}

describe('buildLoggerModuleParams', () => {
  it('[happy path] enables pino-pretty transport in development', () => {
    const http = pinoOptions('development');
    expect(http.level).toBe('debug');
    expect(http.transport).toEqual(expect.objectContaining({ target: 'pino-pretty' }));
  });

  it('[happy path] disables pretty transport in production', () => {
    const http = pinoOptions('production');
    expect(http.level).toBe('info');
    expect(http.transport).toBeUndefined();
  });

  it('[edge case] silences HTTP logs in test', () => {
    const http = pinoOptions('test');
    expect(http.level).toBe('silent');
    expect(http.transport).toBeUndefined();
  });
});