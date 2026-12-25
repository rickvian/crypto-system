import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString } from 'class-validator';
import { trimString } from './dto-helpers';

/** [Extension] POST /auth/login body (docs/openapi.yaml LoginRequest). */
export class LoginDto {
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  username!: string;

  @IsString()
  @IsNotEmpty()
  password!: string;
}
