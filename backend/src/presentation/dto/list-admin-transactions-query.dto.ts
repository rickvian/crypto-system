import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { TransactionType } from '../../domain/entities/transaction.entity';
import {
  AdminTransactionSortBy,
  SortOrder,
} from '../../domain/repositories/transaction-query.repository';
import { ParseQueryInt } from './parse-query-int';

const TRANSACTION_TYPES: readonly TransactionType[] = [
  TransactionType.TOPUP,
  TransactionType.TRANSFER,
];
const SORT_BY_FIELDS: readonly AdminTransactionSortBy[] = ['createdAt', 'amount', 'type'];
const SORT_ORDERS: readonly SortOrder[] = ['asc', 'desc'];

/** Query DTO for GET /admin/transactions (docs/openapi.yaml). */
export class ListAdminTransactionsQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 1000000, default: 1 })
  @IsOptional()
  @ParseQueryInt()
  @IsInt()
  @Min(1)
  @Max(1000000)
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 10 })
  @IsOptional()
  @ParseQueryInt()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ maxLength: 64 })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  search?: string;

  @ApiPropertyOptional({ enum: TRANSACTION_TYPES })
  @IsOptional()
  @IsIn(TRANSACTION_TYPES)
  type?: TransactionType;

  @ApiPropertyOptional({ example: '2026-12-01' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  fromDate?: string;

  @ApiPropertyOptional({ example: '2026-12-12' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  toDate?: string;

  @ApiPropertyOptional({ enum: SORT_BY_FIELDS, default: 'createdAt' })
  @IsOptional()
  @IsIn(SORT_BY_FIELDS)
  sortBy?: AdminTransactionSortBy;

  @ApiPropertyOptional({ enum: SORT_ORDERS, default: 'desc' })
  @IsOptional()
  @IsIn(SORT_ORDERS)
  sortOrder?: SortOrder;
}
