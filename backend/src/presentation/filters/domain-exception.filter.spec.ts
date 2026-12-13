import { DomainError } from '../../domain/errors/domain.error';
import { InsufficientBalanceError } from '../../domain/errors/insufficient-balance.error';
import { InvalidAmountError } from '../../domain/errors/invalid-amount.error';
import { InvalidCredentialsError } from '../../domain/errors/invalid-credentials.error';
import { InvalidUserInputError } from '../../domain/errors/invalid-user-input.error';
import { RecipientNotFoundError } from '../../domain/errors/recipient-not-found.error';
import { SelfTransferError } from '../../domain/errors/self-transfer.error';
import { UsernameTakenError } from '../../domain/errors/username-taken.error';
import { toErrorResponse } from './domain-exception.filter';

class UnmappedError extends DomainError {
  constructor() {
    super('secret internal detail');
  }
}

describe('toErrorResponse', () => {
  it('maps UsernameTakenError to 409 Conflict [happy path]', () => {
    expect(toErrorResponse(new UsernameTakenError('alice'))).toEqual({
      statusCode: 409,
      message: 'Username already exists',
      error: 'Conflict',
    });
  });

  it('maps InvalidCredentialsError to 401 and InvalidUserInputError to 400 [unhappy path]', () => {
    expect(toErrorResponse(new InvalidCredentialsError()).statusCode).toBe(401);
    expect(toErrorResponse(new InvalidUserInputError('bad')).statusCode).toBe(400);
  });

  it('maps RecipientNotFoundError to 404 Not Found [happy path]', () => {
    expect(toErrorResponse(new RecipientNotFoundError('ghost'))).toEqual({
      statusCode: 404,
      message: 'Destination user not found',
      error: 'Not Found',
    });
  });

  it('maps wallet rule violations to 400 Bad Request [unhappy path]', () => {
    expect(toErrorResponse(new InsufficientBalanceError())).toEqual({
      statusCode: 400,
      message: 'Insufficient balance',
      error: 'Bad Request',
    });
    expect(toErrorResponse(new SelfTransferError())).toEqual({
      statusCode: 400,
      message: 'Cannot transfer to yourself',
      error: 'Bad Request',
    });
    expect(
      toErrorResponse(new InvalidAmountError('amount must be greater than 0')).statusCode,
    ).toBe(400);
  });

  it('maps an unmapped domain error to 500 without leaking its message [edge case]', () => {
    expect(toErrorResponse(new UnmappedError())).toEqual({
      statusCode: 500,
      message: 'Internal server error',
      error: 'Internal Server Error',
    });
  });
});
