/**
 * Base class for business rule violations. The presentation layer maps each subclass
 * to an HTTP status code, so the domain never depends on HTTP.
 */
export abstract class DomainError extends Error {
  protected constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

/** Registration with a username that already exists (HTTP 409). */
export class UsernameTakenError extends DomainError {
  constructor(public readonly username: string) {
    super('Username already exists');
  }
}

/** A username or password breaks a domain rule (HTTP 400). */
export class InvalidUserInputError extends DomainError {
  constructor(message: string) {
    super(message);
  }
}

/**
 * Login failed (HTTP 401). One message for unknown user, passwordless user, and wrong password,
 * so the response does not reveal which usernames exist.
 */
export class InvalidCredentialsError extends DomainError {
  constructor() {
    super('Invalid username or password');
  }
}

/**
 * The authenticated user no longer exists (for example after a database reset).
 * Mapped to HTTP 401 because the token no longer identifies anyone.
 */
export class AuthenticatedUserNotFoundError extends DomainError {
  constructor() {
    super('Unauthorized');
  }
}

/** A topup or transfer amount breaks the amount policy (HTTP 400). */
export class InvalidAmountError extends DomainError {
  constructor(message: string) {
    super(message);
  }
}

/** The sender's locked balance is lower than the transfer amount (HTTP 400). */
export class InsufficientBalanceError extends DomainError {
  constructor() {
    super('Insufficient balance');
  }
}

/** POST /transfer names a to_username that does not exist (HTTP 404). */
export class RecipientNotFoundError extends DomainError {
  constructor(public readonly username: string) {
    super('Destination user not found');
  }
}

/** A transfer whose recipient is the sender (HTTP 400, docs/TDD.md section 5). */
export class SelfTransferError extends DomainError {
  constructor() {
    super('Cannot transfer to yourself');
  }
}
