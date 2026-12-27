import { Role, User } from '../../domain/entities/user.entity';

/** Public view of a user returned by POST /auth/login and GET /auth/me. */
export interface UserProfile {
  id: string;
  username: string;
  role: Role;
}

export function toUserProfile(user: Pick<User, 'id' | 'username' | 'role'>): UserProfile {
  return { id: user.id, username: user.username, role: user.role };
}
