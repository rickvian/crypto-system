import { InvalidUserInputError } from '../errors/invalid-user-input.error';
import {
  assertValidNewPassword,
  normalizeUsername,
  utf8ByteLength,
} from './user-credentials.policy';

describe('user credentials policy', () => {
  it('normalizeUsername trims surrounding whitespace [happy path]', () => {
    expect(normalizeUsername('  alice  ')).toBe('alice');
  });

  it('normalizeUsername rejects a blank or whitespace-only username [unhappy path]', () => {
    expect(() => normalizeUsername('')).toThrow(InvalidUserInputError);
    expect(() => normalizeUsername(' \t ')).toThrow(InvalidUserInputError);
  });

  it('normalizeUsername accepts 64 characters and rejects 65 [edge case]', () => {
    expect(normalizeUsername('a'.repeat(64))).toHaveLength(64);
    expect(() => normalizeUsername('a'.repeat(65))).toThrow(InvalidUserInputError);
  });

  it('assertValidNewPassword accepts an 8-character password [happy path]', () => {
    expect(() => assertValidNewPassword('12345678')).not.toThrow();
  });

  it('assertValidNewPassword rejects a password shorter than 8 characters [unhappy path]', () => {
    expect(() => assertValidNewPassword('1234567')).toThrow(InvalidUserInputError);
  });

  it('assertValidNewPassword counts UTF-8 bytes: 72 bytes pass, 73 fail [edge case]', () => {
    // 'é' is 2 UTF-8 bytes: 36 of them are 72 bytes but only 36 characters.
    expect(utf8ByteLength('é'.repeat(36))).toBe(72);
    expect(() => assertValidNewPassword('é'.repeat(36))).not.toThrow();
    expect(() => assertValidNewPassword('é'.repeat(36) + 'a')).toThrow(InvalidUserInputError);
  });
});
