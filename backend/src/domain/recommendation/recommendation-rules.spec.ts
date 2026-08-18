import {
  BUDGET_WARNING_UTILIZATION_THRESHOLD_PERCENT,
  evaluateBudgetRecommendation,
  evaluateGoalRecommendation,
  shouldIncludeSafeToSpend,
} from './recommendation-rules';

describe('evaluateBudgetRecommendation', () => {
  it('returns null when utilization is below the warning threshold', () => {
    const result = evaluateBudgetRecommendation({ categoryId: 'cat-1', utilization: 79.99, status: 'within_limit' });
    expect(result).toBeNull();
  });

  it('returns BUDGET_WARNING at exactly the threshold', () => {
    const result = evaluateBudgetRecommendation({
      categoryId: 'cat-1',
      utilization: BUDGET_WARNING_UTILIZATION_THRESHOLD_PERCENT,
      status: 'within_limit',
    });
    expect(result).toMatchObject({ type: 'BUDGET_WARNING', severity: 'warning', categoryId: 'cat-1' });
  });

  it('returns BUDGET_EXCEEDED when the category status is exceeded, regardless of utilization', () => {
    const result = evaluateBudgetRecommendation({ categoryId: 'cat-1', utilization: 40, status: 'exceeded' });
    expect(result).toMatchObject({ type: 'BUDGET_EXCEEDED', severity: 'critical', categoryId: 'cat-1' });
  });

  it('never includes suggestedAction or advisory language', () => {
    const result = evaluateBudgetRecommendation({ categoryId: 'cat-1', utilization: 90, status: 'within_limit' });
    expect(result?.suggestedAction).toBeUndefined();
  });
});

describe('evaluateGoalRecommendation', () => {
  it('returns null when no investment target is configured', () => {
    const result = evaluateGoalRecommendation({ investmentTarget: 0, projectedInvestment: 0 });
    expect(result).toBeNull();
  });

  it('returns null when the projected investment meets the target', () => {
    const result = evaluateGoalRecommendation({ investmentTarget: 100000, projectedInvestment: 100000 });
    expect(result).toBeNull();
  });

  it('returns GOAL_AT_RISK when the projected investment falls short', () => {
    const result = evaluateGoalRecommendation({ investmentTarget: 100000, projectedInvestment: 60000 });
    expect(result).toMatchObject({ type: 'GOAL_AT_RISK', severity: 'warning' });
  });
});

describe('shouldIncludeSafeToSpend', () => {
  it('is false when confidence is low, even with no issues and positive room to spend', () => {
    expect(
      shouldIncludeSafeToSpend({ existingRecommendations: [], confidence: 'low', safeSpendingLimit: 100000 }),
    ).toBe(false);
  });

  it('is false when safeSpendingLimit is zero or negative', () => {
    expect(
      shouldIncludeSafeToSpend({ existingRecommendations: [], confidence: 'high', safeSpendingLimit: 0 }),
    ).toBe(false);
  });

  it('is false when there is already a warning or critical recommendation', () => {
    expect(
      shouldIncludeSafeToSpend({
        existingRecommendations: [
          { type: 'BUDGET_WARNING', severity: 'warning', title: '', description: '' },
        ],
        confidence: 'high',
        safeSpendingLimit: 100000,
      }),
    ).toBe(false);
  });

  it('is true only when confidence is not low, there is room to spend, and no existing issues', () => {
    expect(
      shouldIncludeSafeToSpend({ existingRecommendations: [], confidence: 'medium', safeSpendingLimit: 50000 }),
    ).toBe(true);
  });
});
