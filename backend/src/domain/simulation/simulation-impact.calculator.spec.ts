import { calculateSimulationImpact } from './simulation-impact.calculator';

describe('calculateSimulationImpact', () => {
  it('is affordable and preserves the goal for a small purchase', () => {
    const result = calculateSimulationImpact({
      amount: 15000,
      monthlyIncome: 500000,
      investmentTarget: 100000,
      totalSpentBefore: 20000,
    });

    expect(result.before.remainingBalance).toBe(480000);
    expect(result.after.remainingBalance).toBe(465000);
    expect(result.affordable).toBe(true);
    expect(result.goalImpact.goalPreserved).toBe(true);
    expect(result.goalImpact.goalShortfall).toBe(0);
    expect(result.financialImpact.balanceChange).toBe(-15000);
    expect(result.financialImpact.investmentChange).toBe(-15000);
  });

  it('is not affordable when the purchase would overdraw the balance', () => {
    const result = calculateSimulationImpact({
      amount: 600000,
      monthlyIncome: 500000,
      investmentTarget: 100000,
      totalSpentBefore: 20000,
    });

    expect(result.after.remainingBalance).toBe(-120000);
    expect(result.affordable).toBe(false);
  });

  it('separates affordable from goalPreserved: a purchase can be affordable but still miss the goal', () => {
    const result = calculateSimulationImpact({
      amount: 350000,
      monthlyIncome: 500000,
      investmentTarget: 200000,
      totalSpentBefore: 0,
    });

    // remainingBalance after = 150000 >= 0 -> affordable
    // projectedInvestment after = 150000 < investmentTarget 200000 -> goal not preserved
    expect(result.affordable).toBe(true);
    expect(result.goalImpact.goalPreserved).toBe(false);
    expect(result.goalImpact.goalShortfall).toBe(50000);
  });

  it('returns a null budgetImpact when no category is simulated', () => {
    const result = calculateSimulationImpact({
      amount: 15000,
      monthlyIncome: 500000,
      investmentTarget: 100000,
      totalSpentBefore: 0,
    });

    expect(result.budgetImpact).toBeNull();
    expect(result.financialImpact.budgetUtilizationChange).toBeNull();
  });

  it('computes budget impact and detects a transition into exceeded', () => {
    const result = calculateSimulationImpact({
      amount: 25000,
      monthlyIncome: 500000,
      investmentTarget: 0,
      totalSpentBefore: 20000,
      categoryImpact: { categoryId: 'cat-1', limitAmount: 40000, consumedBefore: 20000 },
    });

    expect(result.budgetImpact).toMatchObject({
      categoryId: 'cat-1',
      limitAmount: 40000,
      consumedBefore: 20000,
      consumedAfter: 45000,
      remainingBefore: 20000,
      remainingAfter: -5000,
      utilizationBefore: 50,
      utilizationAfter: 112.5,
      statusBefore: 'within_limit',
      statusAfter: 'exceeded',
      willExceed: true,
    });
    expect(result.financialImpact.budgetUtilizationChange).toBe(62.5);
  });

  it('does not flag willExceed when the category was already exceeded', () => {
    const result = calculateSimulationImpact({
      amount: 5000,
      monthlyIncome: 500000,
      investmentTarget: 0,
      totalSpentBefore: 50000,
      categoryImpact: { categoryId: 'cat-1', limitAmount: 40000, consumedBefore: 50000 },
    });

    expect(result.budgetImpact?.statusBefore).toBe('exceeded');
    expect(result.budgetImpact?.statusAfter).toBe('exceeded');
    expect(result.budgetImpact?.willExceed).toBe(false);
  });
});
