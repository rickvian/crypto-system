import { Inject, Injectable } from '@nestjs/common';
import { Role } from '../../domain/entities/user.entity';
import {
  assertValidNewPassword,
  normalizeUsername,
} from '../../domain/policies/user-credentials.policy';
import { USER_REPOSITORY, UserRepository } from '../../domain/repositories/user.repository';
import { PASSWORD_HASHER, PasswordHasher } from '../ports/password-hasher.port';
import { TOKEN_SERVICE, TokenService } from '../ports/token-service.port';

export interface RegisterUserCommand {
  username: string;
  /** [Extension] Optional; enables POST /auth/login for this user. */
  password?: string;
}

export interface RegisterUserResult {
  token: string;
}

/**
 * POST /user (FR-1). Creates a USER-role account with balance 0 and returns a JWT.
 * Duplicate usernames are caught by the UNIQUE constraint (the repository throws
 * UsernameTakenError), which also settles concurrent registrations of one username.
 */
@Injectable()
export class RegisterUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(PASSWORD_HASHER) private readonly passwordHasher: PasswordHasher,
    @Inject(TOKEN_SERVICE) private readonly tokens: TokenService,
  ) {}

  async execute(command: RegisterUserCommand): Promise<RegisterUserResult> {
    const username = normalizeUsername(command.username);
    let passwordHash: string | null = null;
    if (command.password !== undefined) {
      assertValidNewPassword(command.password);
      passwordHash = await this.passwordHasher.hash(command.password);
    }

    const user = await this.users.create({ username, passwordHash, role: Role.USER });
    const token = await this.tokens.sign({
      sub: user.id,
      username: user.username,
      role: user.role,
    });
    return { token };
  }
}
