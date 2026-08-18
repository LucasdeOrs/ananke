import { calculateOccurrenceDate, resolveOccurrence } from './occurrence.calculator';

describe('calculateOccurrenceDate', () => {
  it('keeps the same day when it exists in the target month', () => {
    const startDate = new Date('2026-01-15T00:00:00Z');
    const result = calculateOccurrenceDate(startDate, 3, 2026);
    expect(result).toEqual(new Date(Date.UTC(2026, 2, 15)));
  });

  it('clamps day 31 to 28 in a non-leap February', () => {
    const startDate = new Date('2026-01-31T00:00:00Z');
    const result = calculateOccurrenceDate(startDate, 2, 2026);
    expect(result).toEqual(new Date(Date.UTC(2026, 1, 28)));
  });

  it('clamps day 31 to 29 in a leap February', () => {
    const startDate = new Date('2027-01-31T00:00:00Z');
    // 2028 is a leap year
    const result = calculateOccurrenceDate(startDate, 2, 2028);
    expect(result).toEqual(new Date(Date.UTC(2028, 1, 29)));
  });

  it('does not roll over into the next month when clamping', () => {
    const startDate = new Date('2026-01-31T00:00:00Z');
    const result = calculateOccurrenceDate(startDate, 4, 2026);
    expect(result).toEqual(new Date(Date.UTC(2026, 3, 30)));
  });
});

describe('resolveOccurrence', () => {
  const today = new Date('2026-08-18T12:00:00Z');

  it('is eligible for the start period itself', () => {
    const startDate = new Date('2026-08-01T00:00:00Z');
    const result = resolveOccurrence(startDate, undefined, 8, 2026, today);
    expect(result.eligible).toBe(true);
    expect(result.occurrenceDate).toEqual(new Date(Date.UTC(2026, 7, 1)));
  });

  it('is not eligible for a period before startDate', () => {
    const startDate = new Date('2026-08-01T00:00:00Z');
    const result = resolveOccurrence(startDate, undefined, 7, 2026, today);
    expect(result.eligible).toBe(false);
    expect(result.occurrenceDate).toBeUndefined();
  });

  it('is eligible for a period strictly after startDate (retroactive backfill)', () => {
    const startDate = new Date('2026-01-01T00:00:00Z');
    const result = resolveOccurrence(startDate, undefined, 6, 2026, today);
    expect(result.eligible).toBe(true);
    expect(result.occurrenceDate).toEqual(new Date(Date.UTC(2026, 5, 1)));
  });

  it('is not eligible when the occurrence date is in the future relative to today', () => {
    const startDate = new Date('2026-01-01T00:00:00Z');
    const result = resolveOccurrence(startDate, undefined, 9, 2026, today);
    expect(result.eligible).toBe(false);
  });

  it('is eligible on today\'s own day', () => {
    const startDate = new Date('2026-08-18T00:00:00Z');
    const result = resolveOccurrence(startDate, undefined, 8, 2026, today);
    expect(result.eligible).toBe(true);
    expect(result.occurrenceDate).toEqual(new Date(Date.UTC(2026, 7, 18)));
  });

  it('is not eligible after endDate', () => {
    const startDate = new Date('2026-01-01T00:00:00Z');
    const endDate = new Date('2026-05-01T00:00:00Z');
    const result = resolveOccurrence(startDate, endDate, 6, 2026, today);
    expect(result.eligible).toBe(false);
  });

  it('is eligible in the exact endDate period', () => {
    const startDate = new Date('2026-01-01T00:00:00Z');
    const endDate = new Date('2026-05-01T00:00:00Z');
    const result = resolveOccurrence(startDate, endDate, 5, 2026, today);
    expect(result.eligible).toBe(true);
  });
});
