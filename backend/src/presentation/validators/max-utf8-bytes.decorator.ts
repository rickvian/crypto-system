import { registerDecorator, ValidationOptions } from 'class-validator';

/** Rejects strings longer than maxBytes in UTF-8 (bcrypt only reads the first 72 bytes). */
export function MaxUtf8Bytes(maxBytes: number, validationOptions?: ValidationOptions) {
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
