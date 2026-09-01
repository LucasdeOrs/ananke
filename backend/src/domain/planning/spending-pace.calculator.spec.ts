import { calculateSpendingPace } from './spending-pace.calculator';

describe('calculateSpendingPace', () => {
  it('extrapolates the daily burn rate across the full month', () => {
    const result = calculateSpendingPace({
      totalSpent: 100000,
      monthlyIncome: 500000,
      daysElapsed: 10,
      daysInMonth: 30,
    });

    // 100000 / 10 = 10000/day * 30 days = 300000
    expect(result.extrapolatedSpent).toBe(300000);
    expect(result.extrapolatedInvestment).toBe(200000);
  });

  it('floors extrapolatedInvestment at 0 when the extrapolated spend exceeds income', () => {
    const result = calculateSpendingPace({
      totalSpent: 400000,
      monthlyIncome: 500000,
      daysElapsed: 5,
      daysInMonth: 30,
    });

    // 400000 / 5 = 80000/day * 30 days = 2400000, far above income.
    expect(result.extrapolatedSpent).toBe(2400000);
    expect(result.extrapolatedInvestment).toBe(0);
  });

  it('matches totalSpent exactly when daysElapsed equals daysInMonth (no extrapolation room left)', () => {
    const result = calculateSpendingPace({
      totalSpent: 250000,
      monthlyIncome: 500000,
      daysElapsed: 30,
      daysInMonth: 30,
    });

    expect(result.extrapolatedSpent).toBeCloseTo(250000);
  });

  it('returns zero extrapolated spend when nothing has been spent yet', () => {
    const result = calculateSpendingPace({
      totalSpent: 0,
      monthlyIncome: 500000,
      daysElapsed: 10,
      daysInMonth: 30,
    });

    expect(result.extrapolatedSpent).toBe(0);
    expect(result.extrapolatedInvestment).toBe(500000);
  });
});
