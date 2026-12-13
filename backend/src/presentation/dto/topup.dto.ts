import { IsNumber, IsPositive, Max } from 'class-validator';
import { TOPUP_MAX_EXCLUSIVE } from '../../domain/policies/amount.policy';
import { MONEY_SCALE } from '../../domain/value-objects/money';
import { MaxDecimalPlaces } from '../validators/max-decimal-places.decorator';
import { AMOUNT_NUMBER_OPTIONS } from './amount-number-options';

/** Largest accepted topup: the exclusive 10000000 limit minus one unit of 10^-8. */
const TOPUP_MAX_INCLUSIVE = 9_999_999.99999999;

/** POST /topup body (docs/openapi.yaml): { amount }, 0 < amount < 10000000, up to 8 decimals. */
export class TopupDto {
  @IsNumber(AMOUNT_NUMBER_OPTIONS)
  @MaxDecimalPlaces(MONEY_SCALE)
  @IsPositive()
  @Max(TOPUP_MAX_INCLUSIVE, { message: `amount must be less than ${TOPUP_MAX_EXCLUSIVE}` })
  amount!: number;
}
