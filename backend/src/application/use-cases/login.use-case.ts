import { Inject, Injectable } from '@nestjs/common';
import { InvalidCredentialsError } from '../../domain/errors/invalid-credentials.error';
import { PASSWORD_MAX_BYTES, utf8ByteLength } from '../../domain/policies/user-credentials.policy';
import { USER_REPOSITORY, UserRepository } from '../../domain/repositories/user.repository';
import { PASSWORD_HASHER, PasswordHasher } from '../ports/password-hasher.port';
import { TOKEN_SERVICE, TokenService } from '../ports/token-service.port';
import { toUserProfile, UserProfile } from './user-profile';

export interface LoginCommand {
  username: string;
  password: string;
}

export interface LoginResult {
  token: string;
  user: UserProfile;
}

/**
 * [Extension] POST /auth/login (FR-9). Unknown user, a user registered without a password,
 * and a wrong password all fail with the same InvalidCredentialsError (401).
 */
@Injectable()
export class LoginUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(PASSWORD_HASHER) private readonly passwordHasher: PasswordHasher,
    @Inject(TOKEN_SERVICE) private readonly tokens: TokenService,
  ) {}

  async execute(command: LoginCommand): Promise<LoginResult> {
    // bcrypt ignores bytes past 72, so a longer input could match a stored hash by its prefix.
    if (utf8ByteLength(command.password) > PASSWORD_MAX_BYTES) {
      throw new InvalidCredentialsError();
    }

    const user = await this.users.findByUsername(command.username.trim());
    if (!user?.passwordHash) {
      throw new InvalidCredentialsError();
    }
    if (!(await this.passwordHasher.compare(command.password, user.passwordHash))) {
      throw new InvalidCredentialsError();
    }

    const token = await this.tokens.sign({
      sub: user.id,
      username: user.username,
      role: user.role,
    });
    return { token, user: toUserProfile(user) };
  }
}
