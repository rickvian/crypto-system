import { DomainError } from './domain.error';

/** A transfer whose recipient is the sender (HTTP 400, docs/TDD.md section 5). */
export class SelfTransferError extends DomainError {
  constructor() {
    super('Cannot transfer to yourself');
  }
}
