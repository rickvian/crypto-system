import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength, MinLength, ValidateIf } from 'class-validator';
import {
  PASSWORD_MAX_BYTES,
  PASSWORD_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
} from '../../domain/policies/user-credentials.policy';
import { MaxUtf8Bytes } from '../validators/max-utf8-bytes.decorator';
import { trimString } from './trim-string';

/** POST /user body (docs/openapi.yaml): { username, password? }. */
export class RegisterUserDto {
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(USERNAME_MAX_LENGTH)
  username!: string;

  /** [Extension] Optional. Only an absent field skips validation; null is rejected. */
  @ValidateIf((dto: RegisterUserDto) => dto.password !== undefined)
  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH)
  @MaxUtf8Bytes(PASSWORD_MAX_BYTES)
  password?: string;
}
