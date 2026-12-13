import { Transform } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsPositive, IsString } from 'class-validator';
import { MONEY_SCALE } from '../../domain/value-objects/money';
import { MaxDecimalPlaces } from '../validators/max-decimal-places.decorator';
import { AMOUNT_NUMBER_OPTIONS } from './amount-number-options';
import { trimString } from './trim-string';

/** POST /transfer body (docs/openapi.yaml): { to_username, amount }. */
export class TransferDto {
  /** Trimmed like POST /user usernames, so " bob " reaches bob. */
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  to_username!: string;

  @IsNumber(AMOUNT_NUMBER_OPTIONS)
  @MaxDecimalPlaces(MONEY_SCALE)
  @IsPositive()
  amount!: number;
}
