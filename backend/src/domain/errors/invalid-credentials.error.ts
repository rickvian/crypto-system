import { DomainError } from './domain.error';

/**
 * Login failed (HTTP 401). One message for unknown user, passwordless user, and wrong password,
 * so the response does not reveal which usernames exist.
 */
export class InvalidCredentialsError extends DomainError {
  constructor() {
    super('Invalid username or password');
  }
}
