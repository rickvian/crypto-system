import { DomainError } from './domain.error';

/** A username or password breaks a domain rule (HTTP 400). */
export class InvalidUserInputError extends DomainError {
  constructor(message: string) {
    super(message);
  }
}
