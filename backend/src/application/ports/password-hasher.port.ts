export const PASSWORD_HASHER = Symbol('PASSWORD_HASHER');

/** One-way password hashing (bcrypt in infrastructure). */
export interface PasswordHasher {
  hash(plainText: string): Promise<string>;
  compare(plainText: string, hash: string): Promise<boolean>;
}
