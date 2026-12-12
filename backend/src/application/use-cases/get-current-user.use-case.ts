import { Inject, Injectable } from '@nestjs/common';
import { AuthenticatedUserNotFoundError } from '../../domain/errors/authenticated-user-not-found.error';
import { USER_REPOSITORY, UserRepository } from '../../domain/repositories/user.repository';
import { toUserProfile, UserProfile } from './user-profile';

/** [Extension] GET /auth/me: the profile of the user that owns the token. */
@Injectable()
export class GetCurrentUserUseCase {
  constructor(@Inject(USER_REPOSITORY) private readonly users: UserRepository) {}

  async execute(userId: string): Promise<UserProfile> {
    const user = await this.users.findById(userId);
    if (!user) {
      // The JWT strategy already checks this; the row can still vanish between the two reads.
      throw new AuthenticatedUserNotFoundError();
    }
    return toUserProfile(user);
  }
}
