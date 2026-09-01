import { Projection } from '../../domain/planning/projection.calculator';
import { SPENDING_PACE_MIN_DAYS_ELAPSED } from '../../domain/recommendation/recommendation-rules';
import { Simulation } from '../../domain/simulation/simulation-impact.calculator';
import { RecommendationService } from './recommendation.service';

function buildProjection(overrides: Partial<Projection> = {}): Projection {
  return {
    monthlyIncome: 500000,
    investmentTarget: 100000,
    totalSpent: 50000,
    remainingBalance: 450000,
    projectedInvestment: 450000,
    safeSpendingLimit: 350000,
    confidence: 'high',
    categories: [],
    ...overrides,
  };
}

function buildSimulation(overrides: Partial<Simulation> = {}): Simulation {
  return {
    amount: 15000,
    before: { totalSpent: 20000, remainingBalance: 480000, projectedInvestment: 480000, safeSpendingLimit: 380000 },
    after: { totalSpent: 35000, remainingBalance: 465000, projectedInvestment: 465000, safeSpendingLimit: 365000 },
    affordable: true,
    goalImpact: {
      investmentTarget: 100000,
      projectedInvestmentBefore: 480000,
      projectedInvestmentAfter: 465000,
      goalShortfall: 0,
      goalPreserved: true,
    },
    budgetImpact: null,
    financialImpact: { balanceChange: -15000, investmentChange: -15000, budgetUtilizationChange: null },
    ...overrides,
  };
}

const NON_CURRENT_PERIOD = { month: 1, year: 2000 };

function currentPeriod(): { month: number; year: number } {
  const now = new Date();
  return { month: now.getUTCMonth() + 1, year: now.getUTCFullYear() };
}

describe('RecommendationService', () => {
  const service = new RecommendationService();

  describe('generateForBudgets', () => {
    it('returns one recommendation per category that has an issue', () => {
      const result = service.generateForBudgets([
        { categoryId: 'ok', limitAmount: 1000, consumedAmount: 100, remainingAmount: 900, utilization: 10, status: 'within_limit' },
        { categoryId: 'warn', limitAmount: 1000, consumedAmount: 850, remainingAmount: 150, utilization: 85, status: 'within_limit' },
        { categoryId: 'over', limitAmount: 1000, consumedAmount: 1200, remainingAmount: -200, utilization: 120, status: 'exceeded' },
      ]);

      expect(result).toHaveLength(2);
      expect(result.map((r) => r.type)).toEqual(['BUDGET_WARNING', 'BUDGET_EXCEEDED']);
    });

    it('never appends a SAFE_TO_SPEND fallback (no confidence/safeSpendingLimit context)', () => {
      const result = service.generateForBudgets([
        { categoryId: 'ok', limitAmount: 1000, consumedAmount: 100, remainingAmount: 900, utilization: 10, status: 'within_limit' },
      ]);

      expect(result).toEqual([]);
    });
  });

  describe('generateForProjection', () => {
    it('includes SAFE_TO_SPEND when nothing else is triggered and confidence/room allow it', () => {
      const result = service.generateForProjection(buildProjection(), NON_CURRENT_PERIOD);

      expect(result).toEqual([expect.objectContaining({ type: 'SAFE_TO_SPEND' })]);
    });

    it('does not include SAFE_TO_SPEND when confidence is low', () => {
      const result = service.generateForProjection(buildProjection({ confidence: 'low' }), NON_CURRENT_PERIOD);

      expect(result).toEqual([]);
    });

    it('does not include SAFE_TO_SPEND when there is no room left to spend', () => {
      const result = service.generateForProjection(buildProjection({ safeSpendingLimit: 0 }), NON_CURRENT_PERIOD);

      expect(result).toEqual([]);
    });

    it('includes GOAL_AT_RISK and category recommendations, without SAFE_TO_SPEND, when issues exist', () => {
      const result = service.generateForProjection(
        buildProjection({
          projectedInvestment: 50000,
          categories: [
            { categoryId: 'cat-1', limitAmount: 1000, consumedAmount: 1100, remainingAmount: -100, utilization: 110, status: 'exceeded' },
          ],
        }),
        NON_CURRENT_PERIOD,
      );

      expect(result.map((r) => r.type)).toEqual(['GOAL_AT_RISK', 'BUDGET_EXCEEDED']);
    });

    it('never evaluates spending pace for a period other than the current one', () => {
      // High early burn rate that would trip SPENDING_PACE_WARNING if this were the current period.
      const result = service.generateForProjection(
        buildProjection({ totalSpent: 480000, projectedInvestment: 20000 }),
        NON_CURRENT_PERIOD,
      );

      expect(result.some((r) => r.type === 'SPENDING_PACE_WARNING')).toBe(false);
    });

    it('includes SPENDING_PACE_WARNING for the current period when on track today but trending to miss the goal', () => {
      const period = currentPeriod();
      const daysInMonth = new Date(Date.UTC(period.year, period.month, 0)).getUTCDate();
      const daysElapsed = new Date().getUTCDate();
      if (daysElapsed < SPENDING_PACE_MIN_DAYS_ELAPSED || daysElapsed >= daysInMonth) {
        // Too early in the month to evaluate pace, or the last day (where extrapolated
        // spend can never diverge from today's actual spend) — skip either edge.
        return;
      }

      const monthlyIncome = 500000;
      const investmentTarget = 100000;
      // Spent exactly the "safe" cumulative amount so far today (projectedInvestment ==
      // investmentTarget, i.e. still on track) — but at this pace, extrapolated to the
      // full month, spend will overshoot and the investment goal will be missed.
      const totalSpent = monthlyIncome - investmentTarget;

      const result = service.generateForProjection(
        buildProjection({
          monthlyIncome,
          investmentTarget,
          totalSpent,
          projectedInvestment: investmentTarget,
          safeSpendingLimit: 0,
        }),
        period,
      );

      expect(result).toEqual([expect.objectContaining({ type: 'SPENDING_PACE_WARNING' })]);
    });

    it('does not include SPENDING_PACE_WARNING when GOAL_AT_RISK already covers the same shortfall', () => {
      const result = service.generateForProjection(
        buildProjection({ investmentTarget: 100000, projectedInvestment: 50000, totalSpent: 450000 }),
        currentPeriod(),
      );

      expect(result.some((r) => r.type === 'SPENDING_PACE_WARNING')).toBe(false);
      expect(result.some((r) => r.type === 'GOAL_AT_RISK')).toBe(true);
    });
  });

  describe('generateForSimulation', () => {
    it('includes SAFE_TO_SPEND for a harmless purchase with sufficient confidence', () => {
      const result = service.generateForSimulation(buildSimulation(), 'high');

      expect(result).toEqual([expect.objectContaining({ type: 'SAFE_TO_SPEND' })]);
    });

    it('does not include SAFE_TO_SPEND when confidence is low', () => {
      const result = service.generateForSimulation(buildSimulation(), 'low');

      expect(result).toEqual([]);
    });

    it('includes the after-state budget impact when it crosses into exceeded', () => {
      const result = service.generateForSimulation(
        buildSimulation({
          budgetImpact: {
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
          },
        }),
        'high',
      );

      expect(result).toEqual([expect.objectContaining({ type: 'BUDGET_EXCEEDED', categoryId: 'cat-1' })]);
    });

    it('includes GOAL_AT_RISK when the after-state investment falls short of the target', () => {
      const result = service.generateForSimulation(
        buildSimulation({
          goalImpact: {
            investmentTarget: 100000,
            projectedInvestmentBefore: 480000,
            projectedInvestmentAfter: 60000,
            goalShortfall: 40000,
            goalPreserved: false,
          },
        }),
        'high',
      );

      expect(result).toEqual([expect.objectContaining({ type: 'GOAL_AT_RISK' })]);
    });
  });
});
