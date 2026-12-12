import { InvalidUserInputError } from '../errors/invalid-user-input.error';

/** users.username is VARCHAR(64) (docs/TDD.md 7.1.2). */
export const USERNAME_MAX_LENGTH = 64;
export const PASSWORD_MIN_LENGTH = 8;
/** bcrypt silently ignores input past 72 UTF-8 bytes, so longer passwords are rejected. */
export const PASSWORD_MAX_BYTES = 72;

const encoder = new TextEncoder();

export function utf8ByteLength(value: string): number {
  return encoder.encode(value).length;
}

/** Trims the username and checks it is non-blank and at most 64 characters. */
export function normalizeUsername(raw: string): string {
  const username = raw.trim();
  if (username.length === 0) {
    throw new InvalidUserInputError('username should not be empty');
  }
  if (username.length > USERNAME_MAX_LENGTH) {
    throw new InvalidUserInputError(
      `username must be shorter than or equal to ${USERNAME_MAX_LENGTH} characters`,
    );
  }
  return username;
}

/** Checks a new password: at least 8 characters and at most 72 UTF-8 bytes. */
export function assertValidNewPassword(password: string): void {
  if (password.length < PASSWORD_MIN_LENGTH) {
    throw new InvalidUserInputError(
      `password must be longer than or equal to ${PASSWORD_MIN_LENGTH} characters`,
    );
  }
  if (utf8ByteLength(password) > PASSWORD_MAX_BYTES) {
    throw new InvalidUserInputError(`password must be at most ${PASSWORD_MAX_BYTES} UTF-8 bytes`);
  }
}
