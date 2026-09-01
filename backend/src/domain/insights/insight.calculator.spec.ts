import {
  calculateBudgetHealth,
  calculateCategoryAmounts,
  calculateIsoWeekRange,
  calculatePreviousRange,
  calculateSpendingTrend,
} from './insight.calculator';

describe('calculateCategoryAmounts', () => {
  it('computes percentage of total and sorts descending by amount', () => {
    const result = calculateCategoryAmounts({ food: 30000, transport: 20000, health: 50000 }, 100000);

    expect(result).toEqual([
      { categoryId: 'health', amount: 50000, percentageOfTotal: 50 },
      { categoryId: 'food', amount: 30000, percentageOfTotal: 30 },
      { categoryId: 'transport', amount: 20000, percentageOfTotal: 20 },
    ]);
  });

  it('reports 0% for every category when totalAmount is 0, never NaN', () => {
    const result = calculateCategoryAmounts({ food: 0 }, 0);
    expect(result).toEqual([{ categoryId: 'food', amount: 0, percentageOfTotal: 0 }]);
  });
});

describe('calculateSpendingTrend', () => {
  it('computes total and per-category change amount/percent', () => {
    const trend = calculateSpendingTrend(
      120000,
      100000,
      { food: 50000, transport: 20000 },
      { food: 40000, transport: 20000 },
    );

    expect(trend.currentTotal).toBe(120000);
    expect(trend.previousTotal).toBe(100000);
    expect(trend.changeAmount).toBe(20000);
    expect(trend.changePercent).toBe(20);
    expect(trend.byCategory).toEqual([
      { categoryId: 'food', currentAmount: 50000, previousAmount: 40000, changeAmount: 10000, changePercent: 25 },
      { categoryId: 'transport', currentAmount: 20000, previousAmount: 20000, changeAmount: 0, changePercent: 0 },
    ]);
  });

  it('reports null changePercent when there is no previous-period baseline', () => {
    const trend = calculateSpendingTrend(5000, 0, { shopping: 5000 }, {});

    expect(trend.changePercent).toBeNull();
    expect(trend.byCategory).toEqual([
      { categoryId: 'shopping', currentAmount: 5000, previousAmount: 0, changeAmount: 5000, changePercent: null },
    ]);
  });

  it('includes a category that disappeared (spent previously, nothing this period)', () => {
    const trend = calculateSpendingTrend(0, 8000, {}, { subscriptions: 8000 });

    expect(trend.byCategory).toEqual([
      { categoryId: 'subscriptions', currentAmount: 0, previousAmount: 8000, changeAmount: -8000, changePercent: -100 },
    ]);
  });
});

describe('calculateBudgetHealth', () => {
  it('buckets categories into within-limit / approaching / exceeded using the shared 80% threshold', () => {
    const health = calculateBudgetHealth([
      { categoryId: 'a', limitAmount: 10000, consumedAmount: 5000, remainingAmount: 5000, utilization: 50, status: 'within_limit' },
      { categoryId: 'b', limitAmount: 10000, consumedAmount: 8500, remainingAmount: 1500, utilization: 85, status: 'within_limit' },
      { categoryId: 'c', limitAmount: 10000, consumedAmount: 12000, remainingAmount: -2000, utilization: 120, status: 'exceeded' },
    ]);

    expect(health).toEqual({
      totalBudgets: 3,
      withinLimitCount: 1,
      approachingLimitCount: 1,
      exceededCount: 1,
      totalBudgeted: 30000,
      totalConsumed: 25500,
    });
  });

  it('returns all-zero for an empty category list', () => {
    expect(calculateBudgetHealth([])).toEqual({
      totalBudgets: 0,
      withinLimitCount: 0,
      approachingLimitCount: 0,
      exceededCount: 0,
      totalBudgeted: 0,
      totalConsumed: 0,
    });
  });
});

describe('calculateIsoWeekRange', () => {
  it('returns Monday 00:00 through the following Monday 00:00 (exclusive) for a mid-week date', () => {
    // 2026-08-18 is a Tuesday (UTC).
    const range = calculateIsoWeekRange(new Date('2026-08-18T15:30:00Z'));

    expect(range.start).toEqual(new Date('2026-08-17T00:00:00.000Z'));
    expect(range.end).toEqual(new Date('2026-08-24T00:00:00.000Z'));
  });

  it('treats Sunday as the last day of its week, not the first day of the next', () => {
    // 2026-08-23 is a Sunday (UTC).
    const range = calculateIsoWeekRange(new Date('2026-08-23T10:00:00Z'));

    expect(range.start).toEqual(new Date('2026-08-17T00:00:00.000Z'));
    expect(range.end).toEqual(new Date('2026-08-24T00:00:00.000Z'));
  });

  it('handles a week that spans a month boundary', () => {
    // 2026-09-01 is a Tuesday (UTC), week starts Monday 2026-08-31.
    const range = calculateIsoWeekRange(new Date('2026-09-01T00:00:00Z'));

    expect(range.start).toEqual(new Date('2026-08-31T00:00:00.000Z'));
    expect(range.end).toEqual(new Date('2026-09-07T00:00:00.000Z'));
  });
});

describe('calculatePreviousRange', () => {
  it('returns the immediately preceding range of the same duration', () => {
    const range = { start: new Date('2026-08-17T00:00:00.000Z'), end: new Date('2026-08-24T00:00:00.000Z') };

    const previous = calculatePreviousRange(range);

    expect(previous).toEqual({ start: new Date('2026-08-10T00:00:00.000Z'), end: new Date('2026-08-17T00:00:00.000Z') });
  });
});
