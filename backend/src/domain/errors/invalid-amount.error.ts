import { DomainError } from './domain.error';

/** A topup or transfer amount breaks the amount policy (HTTP 400). */
export class InvalidAmountError extends DomainError {
  constructor(message: string) {
    super(message);
  }
}
