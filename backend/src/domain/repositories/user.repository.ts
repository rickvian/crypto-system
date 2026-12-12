import { Role, User } from '../entities/user.entity';

/** DI token for the UserRepository port. Infrastructure binds it to the Prisma adapter. */
export const USER_REPOSITORY = Symbol('USER_REPOSITORY');

export interface CreateUserData {
  username: string;
  passwordHash: string | null;
  role: Role;
}

/**
 * Persistence port for users. Implementations must throw UsernameTakenError when the
 * username already exists, so callers never see storage-specific errors.
 */
export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByUsername(username: string): Promise<User | null>;
  create(data: CreateUserData): Promise<User>;
}
