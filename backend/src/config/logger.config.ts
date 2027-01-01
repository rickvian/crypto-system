import type { Params } from 'nestjs-pino';
import type { EnvironmentVariables } from './env.validation';

/** HTTP request logging via pino; pretty colorized output in development only. */
export function buildLoggerModuleParams(
  nodeEnv: EnvironmentVariables['NODE_ENV'],
): Params {
  const isProduction = nodeEnv === 'production';
  const isTest = nodeEnv === 'test';

  return {
    pinoHttp: {
      level: isTest ? 'silent' : isProduction ? 'info' : 'debug',
      transport:
        isProduction || isTest
          ? undefined
          : {
              target: 'pino-pretty',
              options: {
                colorize: true,
                translateTime: 'SYS:HH:MM:ss',
                ignore: 'pid,hostname',
              },
            },
      redact: {
        paths: ['req.headers.authorization', 'req.headers.cookie'],
        remove: true,
      },
      autoLogging: {
        ignore: (req) => req.url === '/health',
      },
    },
  };
}