import { DomainError } from './domain.error';

/** The sender's locked balance is lower than the transfer amount (HTTP 400). */
export class InsufficientBalanceError extends DomainError {
  constructor() {
    super('Insufficient balance');
  }
}
