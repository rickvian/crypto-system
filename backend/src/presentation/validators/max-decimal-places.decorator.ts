import { registerDecorator, ValidationOptions } from 'class-validator';
import { decimalPlaces, numberToDecimal } from '../../domain/value-objects/money';

/**
 * Checks that a finite number has at most maxPlaces decimal places, counted on its exact decimal
 * form. Replaces IsNumber's maxDecimalPlaces, which reads String(value) and crashes on exponent
 * notation such as 1e-8 (a 500 instead of a 400). Non-numbers are left to @IsNumber.
 */
export function MaxDecimalPlaces(maxPlaces: number, options?: ValidationOptions) {
  return (target: object, propertyName: string): void => {
    registerDecorator({
      name: 'maxDecimalPlaces',
      target: target.constructor,
      propertyName,
      constraints: [maxPlaces],
      options: {
        message: `${propertyName} must have at most ${maxPlaces} decimal places`,
        ...options,
      },
      validator: {
        validate(value: unknown): boolean {
          if (typeof value !== 'number' || !Number.isFinite(value)) {
            return true;
          }
          return decimalPlaces(numberToDecimal(value)) <= maxPlaces;
        },
      },
    });
  };
}
