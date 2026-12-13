import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { TopupDto } from './topup.dto';
import { TransferDto } from './transfer.dto';

async function errorsFor<T extends object>(cls: new () => T, body: object): Promise<string[]> {
  const errors = await validate(plainToInstance(cls, body), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.map((error) => error.property);
}

describe('TopupDto', () => {
  it('accepts integer and 8-decimal amounts [happy path]', async () => {
    expect(await errorsFor(TopupDto, { amount: 1000 })).toEqual([]);
    expect(await errorsFor(TopupDto, { amount: 0.12345678 })).toEqual([]);
  });

  it('accepts 0.00000001 and 9999999.99999999, rejects 10000000 [edge case]', async () => {
    expect(await errorsFor(TopupDto, { amount: 0.00000001 })).toEqual([]);
    expect(await errorsFor(TopupDto, { amount: 9999999.99999999 })).toEqual([]);
    expect(await errorsFor(TopupDto, { amount: 10_000_000 })).toEqual(['amount']);
  });

  it.each([
    ['0', { amount: 0 }],
    ['a negative amount', { amount: -1 }],
    ['10000001', { amount: 10_000_001 }],
    ['9 decimal places', { amount: 1.123456789 }],
    ['1e-9 (exponent notation)', { amount: 1e-9 }],
    ['NaN', { amount: Number.NaN }],
    ['Infinity', { amount: Infinity }],
    ['a numeric string', { amount: '100' }],
    ['a boolean', { amount: true }],
    ['null', { amount: null }],
    ['a missing amount', {}],
  ])('rejects %s [unhappy path]', async (_label, body) => {
    expect(await errorsFor(TopupDto, body)).toEqual(['amount']);
  });

  it('rejects an unknown property [unhappy path]', async () => {
    expect(await errorsFor(TopupDto, { amount: 5, currency: 'BTC' })).toEqual(['currency']);
  });
});

describe('TransferDto', () => {
  it('accepts a username and amount and trims the username [happy path]', async () => {
    expect(plainToInstance(TransferDto, { to_username: ' bob ', amount: 1 }).to_username).toBe(
      'bob',
    );
    expect(await errorsFor(TransferDto, { to_username: 'bob', amount: 12_000_000 })).toEqual([]);
  });

  it.each([
    ['a missing to_username', { amount: 1 }, ['to_username']],
    ['a blank to_username', { to_username: '   ', amount: 1 }, ['to_username']],
    ['a non-string to_username', { to_username: 7, amount: 1 }, ['to_username']],
    ['amount 0', { to_username: 'bob', amount: 0 }, ['amount']],
    ['a negative amount', { to_username: 'bob', amount: -3 }, ['amount']],
    ['9 decimal places', { to_username: 'bob', amount: 0.123456789 }, ['amount']],
    ['1e-9 (exponent notation)', { to_username: 'bob', amount: 1e-9 }, ['amount']],
    ['a string amount', { to_username: 'bob', amount: '5' }, ['amount']],
    ['an unknown property', { to_username: 'bob', amount: 1, note: 'x' }, ['note']],
  ])('rejects %s [unhappy path]', async (_label, body, properties) => {
    expect(await errorsFor(TransferDto, body)).toEqual(properties);
  });
});
