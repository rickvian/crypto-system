import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { LoginDto } from './login.dto';
import { RegisterUserDto } from './register-user.dto';

async function errorsFor<T extends object>(cls: new () => T, body: object): Promise<string[]> {
  const errors = await validate(plainToInstance(cls, body), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.map((error) => error.property);
}

describe('RegisterUserDto', () => {
  it('accepts a username alone and trims it [happy path]', async () => {
    const dto = plainToInstance(RegisterUserDto, { username: '  alice ' });
    expect(dto.username).toBe('alice');
    expect(await errorsFor(RegisterUserDto, { username: '  alice ' })).toEqual([]);
  });

  it('rejects blank, missing, and non-string usernames [unhappy path]', async () => {
    expect(await errorsFor(RegisterUserDto, { username: '   ' })).toEqual(['username']);
    expect(await errorsFor(RegisterUserDto, {})).toEqual(['username']);
    expect(await errorsFor(RegisterUserDto, { username: 42 })).toEqual(['username']);
  });

  it('accepts 64 username characters and 72 password bytes, rejects one more [edge case]', async () => {
    expect(
      await errorsFor(RegisterUserDto, { username: 'a'.repeat(64), password: 'é'.repeat(36) }),
    ).toEqual([]);
    expect(await errorsFor(RegisterUserDto, { username: 'a'.repeat(65) })).toEqual(['username']);
    expect(
      await errorsFor(RegisterUserDto, { username: 'bob', password: 'é'.repeat(36) + 'a' }),
    ).toEqual(['password']);
  });

  it('rejects a null or short password [unhappy path]', async () => {
    expect(await errorsFor(RegisterUserDto, { username: 'bob', password: null })).toEqual([
      'password',
    ]);
    expect(await errorsFor(RegisterUserDto, { username: 'bob', password: 'short' })).toEqual([
      'password',
    ]);
  });
});

describe('LoginDto', () => {
  it('accepts a username and password [happy path]', async () => {
    expect(await errorsFor(LoginDto, { username: 'admin', password: 'x' })).toEqual([]);
  });

  it('rejects missing or empty fields [unhappy path]', async () => {
    expect(await errorsFor(LoginDto, { username: 'admin' })).toEqual(['password']);
    expect(await errorsFor(LoginDto, { username: ' ', password: '' })).toEqual([
      'username',
      'password',
    ]);
  });
});
