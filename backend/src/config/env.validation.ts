import 'reflect-metadata';
import { plainToInstance, Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  registerDecorator,
  validateSync,
  ValidationOptions,
} from 'class-validator';

/** Shortest JWT_SECRET accepted at startup (HS256 needs a key of at least 256 bits). */
export const MIN_JWT_SECRET_LENGTH = 32;

/** bcrypt silently truncates inputs past 72 UTF-8 bytes. */
export const MAX_BCRYPT_PASSWORD_BYTES = 72;

const trimString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

function MaxUtf8Bytes(maxBytes: number, validationOptions?: ValidationOptions) {
  return (object: object, propertyName: string): void => {
    registerDecorator({
      name: 'maxUtf8Bytes',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          return typeof value === 'string' && Buffer.byteLength(value, 'utf8') <= maxBytes;
        },
        defaultMessage(): string {
          return `${propertyName} must be at most ${maxBytes} UTF-8 bytes`;
        },
      },
    });
  };
}

function HasCorsOrigins(validationOptions?: ValidationOptions) {
  return (object: object, propertyName: string): void => {
    registerDecorator({
      name: 'hasCorsOrigins',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          if (typeof value !== 'string') {
            return false;
          }
          return (
            value
              .split(',')
              .map((origin) => origin.trim())
              .filter(Boolean).length > 0
          );
        },
        defaultMessage(): string {
          return `${propertyName} must contain at least one non-empty origin`;
        },
      },
    });
  };
}

/**
 * Environment contract for the API (docs/TDD.md 7.5.5 and 7.12). The app refuses to start
 * when any value is missing or invalid, so misconfiguration fails fast instead of at request time.
 */
export class EnvironmentVariables {
  @IsOptional()
  @IsIn(['development', 'test', 'production'])
  NODE_ENV: 'development' | 'test' | 'production' = 'development';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 9000;

  @IsString()
  @Matches(/^postgres(ql)?:\/\//, {
    message: 'DATABASE_URL must be a postgresql:// connection string',
  })
  DATABASE_URL!: string;

  @Transform(trimString)
  @IsString()
  @MinLength(MIN_JWT_SECRET_LENGTH, {
    message: `JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters`,
  })
  JWT_SECRET!: string;

  /** Positive lifetime accepted by @nestjs/jwt, for example 24h, 30m, or 3600 (seconds). */
  @IsString()
  @Matches(/^[1-9]\d*(ms|s|m|h|d)?$/, {
    message: 'JWT_EXPIRES_IN must be a positive duration like 24h, 30m, or 3600',
  })
  JWT_EXPIRES_IN = '24h';

  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  ADMIN_USERNAME!: string;

  @IsString()
  @MinLength(8)
  @MaxUtf8Bytes(MAX_BCRYPT_PASSWORD_BYTES, {
    message: `ADMIN_PASSWORD must be at most ${MAX_BCRYPT_PASSWORD_BYTES} UTF-8 bytes`,
  })
  ADMIN_PASSWORD!: string;

  /** bcrypt cost: 10 for development and tests, 12 recommended for production (OWASP). */
  @Type(() => Number)
  @IsInt()
  @Min(4)
  @Max(15)
  BCRYPT_ROUNDS: number = 10;

  /** Comma-separated list of allowed dashboard origins. */
  @IsString()
  @HasCorsOrigins()
  CORS_ORIGIN = 'http://localhost:5173';
}

/**
 * Validator for ConfigModule.forRoot({ validate }). Converts numeric strings, applies defaults,
 * and throws one error listing every invalid variable.
 */
export function validateEnv(config: Record<string, unknown>): EnvironmentVariables {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
    exposeDefaultValues: true,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });
  if (errors.length > 0) {
    const details = errors
      .flatMap((error) => Object.values(error.constraints ?? {}))
      .map((message) => `- ${message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${details}`);
  }
  return validated;
}
