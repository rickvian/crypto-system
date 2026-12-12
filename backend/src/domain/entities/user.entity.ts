/** User roles. ADMIN is an extension that closes spec gap 2 (docs/TDD.md 1.4). */
export enum Role {
  USER = 'USER',
  ADMIN = 'ADMIN',
}

/**
 * A wallet user. Each user owns exactly one wallet, so the balance lives on the user.
 * Money values are decimal strings to avoid floating point drift inside the domain.
 */
export interface User {
  id: string;
  username: string;
  passwordHash: string | null;
  role: Role;
  balance: string;
  createdAt: Date;
  updatedAt: Date;
}
