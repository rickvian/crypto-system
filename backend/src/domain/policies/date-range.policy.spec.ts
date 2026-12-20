import { InvalidUserInputError } from '../errors/invalid-user-input.error';
import { parseDateRange } from './date-range.policy';

describe('parseDateRange', () => {
  it('returns empty bounds when both inputs are omitted [happy path]', () => {
    expect(parseDateRange(undefined, undefined)).toEqual({
      fromDate: undefined,
      toDate: undefined,
    });
  });

  it('parses date-only bounds with exclusive next-day midnight for toDate [happy path]', () => {
    const result = parseDateRange('2026-12-01', '2026-12-12');
    expect(result.fromDate?.toISOString()).toBe('2026-12-01T00:00:00.000Z');
    expect(result.toDate).toEqual({
      value: new Date('2026-12-13T00:00:00.000Z'),
      inclusive: false,
    });
  });

  it('parses full ISO 8601 timestamps as inclusive bounds [happy path]', () => {
    const result = parseDateRange('2026-12-01T08:00:00.000Z', '2026-12-01T18:30:00.500Z');
    expect(result.fromDate?.toISOString()).toBe('2026-12-01T08:00:00.000Z');
    expect(result.toDate).toEqual({
      value: new Date('2026-12-01T18:30:00.500Z'),
      inclusive: true,
    });
  });

  it('allows same-day date-only fromDate and toDate [edge case]', () => {
    const result = parseDateRange('2026-12-12', '2026-12-12');
    expect(result.fromDate?.toISOString()).toBe('2026-12-12T00:00:00.000Z');
    expect(result.toDate?.value.toISOString()).toBe('2026-12-13T00:00:00.000Z');
    expect(result.toDate?.inclusive).toBe(false);
  });

  it('rejects impossible calendar dates like 2026-02-30 [unhappy path]', () => {
    expect(() => parseDateRange('2026-02-30', undefined)).toThrow(InvalidUserInputError);
    expect(() => parseDateRange(undefined, '2026-13-01')).toThrow(InvalidUserInputError);
  });

  it('rejects malformed date strings [unhappy path]', () => {
    expect(() => parseDateRange('not-a-date', undefined)).toThrow(InvalidUserInputError);
    expect(() => parseDateRange(undefined, '12/01/2026')).toThrow(InvalidUserInputError);
  });

  it('rejects inverted date ranges where fromDate is after toDate [unhappy path]', () => {
    expect(() => parseDateRange('2026-12-15', '2026-12-12')).toThrow(InvalidUserInputError);
    expect(() => parseDateRange('2026-12-12T10:00:00Z', '2026-12-12T09:59:59Z')).toThrow(
      InvalidUserInputError,
    );
  });
});
