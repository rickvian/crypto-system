import { Inject, Injectable } from '@nestjs/common';
import {
  buildUtcDayWindow,
  DailyVolumeEntry,
  normalizeTypeBreakdown,
  TypeBreakdownEntry,
  zeroFillDailyVolume,
} from '../../domain/policies/analytics.policy';
import {
  TRANSACTION_QUERY_REPOSITORY,
  TransactionQueryRepository,
} from '../../domain/repositories/transaction-query.repository';
import { toJsonNumber } from '../../domain/value-objects/money';

export const DEFAULT_ANALYTICS_DAYS = 30;

export interface AnalyticsSummaryView {
  totals: {
    users: number;
    transactions: number;
    topupVolume: number;
    transferVolume: number;
  };
  dailyVolume: DailyVolumeEntry[];
  typeBreakdown: TypeBreakdownEntry[];
}

/**
 * GET /admin/analytics/summary: KPI totals, zero-filled UTC daily volume series, and type
 * breakdown. Top users are fetched by the dashboard from GET /top_users directly.
 */
@Injectable()
export class GetAdminAnalyticsSummaryUseCase {
  constructor(
    @Inject(TRANSACTION_QUERY_REPOSITORY)
    private readonly queries: TransactionQueryRepository,
  ) {}

  async execute(days: number = DEFAULT_ANALYTICS_DAYS, now?: Date): Promise<AnalyticsSummaryView> {
    const window = buildUtcDayWindow(days, now);
    const raw = await this.queries.getAnalyticsSummary(window.windowStart, window.windowEnd);

    return {
      totals: {
        users: raw.totals.users,
        transactions: raw.totals.transactions,
        topupVolume: toJsonNumber(raw.totals.topupVolume),
        transferVolume: toJsonNumber(raw.totals.transferVolume),
      },
      dailyVolume: zeroFillDailyVolume(window.dates, raw.dailyRows),
      typeBreakdown: normalizeTypeBreakdown(raw.typeBreakdown),
    };
  }
}
