import { Role } from '../../domain/entities/user.entity';

/**
 * The caller of a protected endpoint, loaded from the database by the JWT strategy.
 * The role comes from the user row, so a role change applies to existing tokens.
 */
export interface AuthenticatedUser {
  id: string;
  username: string;
  role: Role;
}
