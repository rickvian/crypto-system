import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus, Logger } from '@nestjs/common';
import { Response } from 'express';
import { AuthenticatedUserNotFoundError } from '../../domain/errors/authenticated-user-not-found.error';
import { DomainError } from '../../domain/errors/domain.error';
import { InsufficientBalanceError } from '../../domain/errors/insufficient-balance.error';
import { InvalidAmountError } from '../../domain/errors/invalid-amount.error';
import { InvalidCredentialsError } from '../../domain/errors/invalid-credentials.error';
import { InvalidUserInputError } from '../../domain/errors/invalid-user-input.error';
import { RecipientNotFoundError } from '../../domain/errors/recipient-not-found.error';
import { SelfTransferError } from '../../domain/errors/self-transfer.error';
import { UsernameTakenError } from '../../domain/errors/username-taken.error';

export interface ErrorResponseBody {
  statusCode: number;
  message: string;
  error: string;
}

const STATUS_BY_ERROR = new Map<abstract new (...args: never[]) => DomainError, HttpStatus>([
  [InvalidUserInputError, HttpStatus.BAD_REQUEST],
  [InvalidCredentialsError, HttpStatus.UNAUTHORIZED],
  [AuthenticatedUserNotFoundError, HttpStatus.UNAUTHORIZED],
  [UsernameTakenError, HttpStatus.CONFLICT],
  [InvalidAmountError, HttpStatus.BAD_REQUEST],
  [InsufficientBalanceError, HttpStatus.BAD_REQUEST],
  [SelfTransferError, HttpStatus.BAD_REQUEST],
  [RecipientNotFoundError, HttpStatus.NOT_FOUND],
]);

const ERROR_NAMES: Partial<Record<HttpStatus, string>> = {
  [HttpStatus.BAD_REQUEST]: 'Bad Request',
  [HttpStatus.UNAUTHORIZED]: 'Unauthorized',
  [HttpStatus.NOT_FOUND]: 'Not Found',
  [HttpStatus.CONFLICT]: 'Conflict',
};

/** Maps a domain error to its HTTP status. Unmapped domain errors are treated as server bugs (500). */
export function toErrorResponse(exception: DomainError): ErrorResponseBody {
  for (const [errorClass, status] of STATUS_BY_ERROR) {
    if (exception instanceof errorClass) {
      return { statusCode: status, message: exception.message, error: ERROR_NAMES[status] ?? '' };
    }
  }
  return {
    statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
    message: 'Internal server error',
    error: 'Internal Server Error',
  };
}

/**
 * Global filter that turns domain errors into the NestJS error shape
 * { statusCode, message, error } (docs/openapi.yaml Error schema). The domain stays HTTP-free.
 */
@Catch(DomainError)
export class DomainExceptionFilter implements ExceptionFilter<DomainError> {
  private readonly logger = new Logger(DomainExceptionFilter.name);

  catch(exception: DomainError, host: ArgumentsHost): void {
    const body = toErrorResponse(exception);
    if (body.statusCode >= 500) {
      this.logger.error(`Unmapped domain error: ${exception.name}`, exception.stack);
    }
    host.switchToHttp().getResponse<Response>().status(body.statusCode).json(body);
  }
}
