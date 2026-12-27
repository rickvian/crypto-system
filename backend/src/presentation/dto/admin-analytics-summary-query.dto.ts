import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { ParseQueryInt } from './parse-query-int';

/** Query DTO for GET /admin/analytics/summary (docs/openapi.yaml). */
export class AdminAnalyticsSummaryQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 365, default: 30 })
  @IsOptional()
  @ParseQueryInt()
  @IsInt()
  @Min(1)
  @Max(365)
  days?: number;
}
