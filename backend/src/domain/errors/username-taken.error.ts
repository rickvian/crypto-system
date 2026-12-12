import { DomainError } from './domain.error';

/** Registration with a username that already exists (HTTP 409). */
export class UsernameTakenError extends DomainError {
  constructor(public readonly username: string) {
    super('Username already exists');
  }
}
