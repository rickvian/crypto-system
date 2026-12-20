import { ArgumentMetadata, BadRequestException } from '@nestjs/common';
import { createValidationPipe } from '../../app.setup';
import { TransactionType } from '../../domain/entities/transaction.entity';
import { AdminAnalyticsSummaryQueryDto } from './admin-analytics-summary-query.dto';
import { ListAdminTransactionsQueryDto } from './list-admin-transactions-query.dto';

const pipe = createValidationPipe();

const listMeta: ArgumentMetadata = { type: 'query', metatype: ListAdminTransactionsQueryDto };
const analyticsMeta: ArgumentMetadata = { type: 'query', metatype: AdminAnalyticsSummaryQueryDto };

describe('Phase 4 query DTO validation', () => {
  it('accepts valid ListAdminTransactionsQueryDto query strings [happy path]', async () => {
    const result = (await pipe.transform(
      {
        page: '2',
        limit: '25',
        search: 'alice',
        type: 'TRANSFER',
        fromDate: '2026-12-01',
        toDate: '2026-12-12',
        sortBy: 'amount',
        sortOrder: 'asc',
      },
      listMeta,
    )) as ListAdminTransactionsQueryDto;

    expect(result).toEqual({
      page: 2,
      limit: 25,
      search: 'alice',
      type: TransactionType.TRANSFER,
      fromDate: '2026-12-01',
      toDate: '2026-12-12',
      sortBy: 'amount',
      sortOrder: 'asc',
    });
  });

  it('accepts empty query objects for both DTOs [edge case]', async () => {
    await expect(pipe.transform({}, listMeta)).resolves.toEqual({});
    await expect(pipe.transform({}, analyticsMeta)).resolves.toEqual({});
  });

  it('accepts boundary values for limit and days [edge case]', async () => {
    const listRes = (await pipe.transform(
      { page: '1', limit: '100' },
      listMeta,
    )) as ListAdminTransactionsQueryDto;
    expect(listRes).toEqual({ page: 1, limit: 100 });

    const minDays = (await pipe.transform(
      { days: '1' },
      analyticsMeta,
    )) as AdminAnalyticsSummaryQueryDto;
    const maxDays = (await pipe.transform(
      { days: '365' },
      analyticsMeta,
    )) as AdminAnalyticsSummaryQueryDto;
    expect(minDays).toEqual({ days: 1 });
    expect(maxDays).toEqual({ days: 365 });
  });

  it('rejects out-of-range or non-integer pagination and days params [unhappy path]', async () => {
    await expect(pipe.transform({ page: '0' }, listMeta)).rejects.toThrow(BadRequestException);
    await expect(pipe.transform({ page: '1.5' }, listMeta)).rejects.toThrow(BadRequestException);
    await expect(pipe.transform({ page: '' }, listMeta)).rejects.toThrow(BadRequestException);
    await expect(pipe.transform({ limit: '101' }, listMeta)).rejects.toThrow(BadRequestException);
    await expect(pipe.transform({ days: '0' }, analyticsMeta)).rejects.toThrow(BadRequestException);
    await expect(pipe.transform({ days: '366' }, analyticsMeta)).rejects.toThrow(
      BadRequestException,
    );
    await expect(pipe.transform({ days: 'abc' }, analyticsMeta)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects invalid enum values and unknown query params [unhappy path]', async () => {
    await expect(pipe.transform({ type: 'WITHDRAW' }, listMeta)).rejects.toThrow(
      BadRequestException,
    );
    await expect(pipe.transform({ sortBy: 'username' }, listMeta)).rejects.toThrow(
      BadRequestException,
    );
    await expect(pipe.transform({ sortOrder: 'up' }, listMeta)).rejects.toThrow(
      BadRequestException,
    );
    await expect(pipe.transform({ extra: '1' }, listMeta)).rejects.toThrow(BadRequestException);
    await expect(pipe.transform({ extra: '1' }, analyticsMeta)).rejects.toThrow(
      BadRequestException,
    );
  });
});
