import { calculateProjection } from './projection.calculator';

describe('calculateProjection', () => {
  it('computes remainingBalance and projectedInvestment when spending is below income', () => {
    const result = calculateProjection({
      monthlyIncome: 500000,
      investmentTarget: 200000,
      totalSpent: 150000,
      categoryConsumptions: [],
    });

    expect(result.remainingBalance).toBe(350000);
    expect(result.projectedInvestment).toBe(350000);
  });

  it('floors projectedInvestment at 0 when spending exceeds income', () => {
    const result = calculateProjection({
      monthlyIncome: 100000,
      investmentTarget: 0,
      totalSpent: 150000,
      categoryConsumptions: [],
    });

    expect(result.remainingBalance).toBe(-50000);
    expect(result.projectedInvestment).toBe(0);
  });

  it('computes safeSpendingLimit reserving the investment target', () => {
    const result = calculateProjection({
      monthlyIncome: 500000,
      investmentTarget: 200000,
      totalSpent: 100000,
      categoryConsumptions: [],
    });

    expect(result.safeSpendingLimit).toBe(200000);
  });

  it('floors safeSpendingLimit at 0 when income cannot cover spending plus the goal', () => {
    const result = calculateProjection({
      monthlyIncome: 200000,
      investmentTarget: 200000,
      totalSpent: 150000,
      categoryConsumptions: [],
    });

    expect(result.safeSpendingLimit).toBe(0);
  });

  it('reuses calculateBudgetConsumption for each category', () => {
    const result = calculateProjection({
      monthlyIncome: 500000,
      investmentTarget: 100000,
      totalSpent: 30000,
      categoryConsumptions: [{ categoryId: 'cat-1', limitAmount: 45000, consumedAmount: 30000 }],
    });

    expect(result.categories).toEqual([
      {
        categoryId: 'cat-1',
        limitAmount: 45000,
        consumedAmount: 30000,
        remainingAmount: 15000,
        utilization: 66.67,
        status: 'within_limit',
      },
    ]);
  });

  describe('confidence', () => {
    it('is low when monthlyIncome is zero (profile not configured)', () => {
      const result = calculateProjection({
        monthlyIncome: 0,
        investmentTarget: 0,
        totalSpent: 0,
        categoryConsumptions: [{ categoryId: 'cat-1', limitAmount: 1000, consumedAmount: 0 }],
      });

      expect(result.confidence).toBe('low');
    });

    it('is medium when income is configured but no budgets exist', () => {
      const result = calculateProjection({
        monthlyIncome: 500000,
        investmentTarget: 100000,
        totalSpent: 0,
        categoryConsumptions: [],
      });

      expect(result.confidence).toBe('medium');
    });

    it('is high when income is configured and budgets exist', () => {
      const result = calculateProjection({
        monthlyIncome: 500000,
        investmentTarget: 100000,
        totalSpent: 0,
        categoryConsumptions: [{ categoryId: 'cat-1', limitAmount: 1000, consumedAmount: 0 }],
      });

      expect(result.confidence).toBe('high');
    });
  });
});
