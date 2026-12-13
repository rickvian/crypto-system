import { DomainError } from './domain.error';

/** POST /transfer names a to_username that does not exist (HTTP 404). */
export class RecipientNotFoundError extends DomainError {
  constructor(public readonly username: string) {
    super('Destination user not found');
  }
}
