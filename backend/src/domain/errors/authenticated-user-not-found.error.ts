import { DomainError } from './domain.error';

/**
 * The authenticated user no longer exists (for example after a database reset).
 * Mapped to HTTP 401 because the token no longer identifies anyone.
 */
export class AuthenticatedUserNotFoundError extends DomainError {
  constructor() {
    super('Unauthorized');
  }
}
