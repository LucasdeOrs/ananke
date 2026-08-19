import { BudgetStatus } from '../budget/budget-consumption.calculator';
import { ConfidenceLevel } from '../planning/projection.calculator';
import { Recommendation } from './recommendation.model';

// Single source of truth for the "approaching budget" threshold — never
// duplicate this percentage elsewhere.
export const BUDGET_WARNING_UTILIZATION_THRESHOLD_PERCENT = 80;

export interface CategoryConsumptionForRecommendation {
  categoryId: string;
  utilization: number;
  status: BudgetStatus;
}

export function evaluateBudgetRecommendation(category: CategoryConsumptionForRecommendation): Recommendation | null {
  if (category.status === 'exceeded') {
    return {
      type: 'BUDGET_EXCEEDED',
      severity: 'critical',
      title: 'Budget exceeded',
      description: `This category is at ${category.utilization}% of its budget for the period.`,
      categoryId: category.categoryId,
    };
  }

  if (category.utilization >= BUDGET_WARNING_UTILIZATION_THRESHOLD_PERCENT) {
    return {
      type: 'BUDGET_WARNING',
      severity: 'warning',
      title: 'Approaching budget limit',
      description: `This category is at ${category.utilization}% of its budget for the period.`,
      categoryId: category.categoryId,
    };
  }

  return null;
}

export interface GoalProgressForRecommendation {
  investmentTarget: number;
  projectedInvestment: number;
}

export function evaluateGoalRecommendation(goal: GoalProgressForRecommendation): Recommendation | null {
  if (goal.investmentTarget <= 0) {
    // No investment target configured yet — nothing to evaluate against.
    return null;
  }

  if (goal.projectedInvestment < goal.investmentTarget) {
    const progressPercent = round2((goal.projectedInvestment / goal.investmentTarget) * 100);
    return {
      type: 'GOAL_AT_RISK',
      severity: 'warning',
      title: 'Investment goal at risk',
      description: `Projected investment currently covers ${progressPercent}% of the monthly investment target.`,
    };
  }

  return null;
}

// Avoids firing off a single early-month expense before there's enough
// data for a daily burn rate to mean anything.
export const SPENDING_PACE_MIN_DAYS_ELAPSED = 5;

export interface SpendingPaceForRecommendation {
  investmentTarget: number;
  projectedInvestment: number;
  extrapolatedInvestment: number;
  daysElapsed: number;
}

// Distinct from GOAL_AT_RISK: that one fires once the goal has already
// slipped today; this one fires while still on track today but trending to
// miss it by month-end at the current daily spending pace — so it never
// fires alongside GOAL_AT_RISK for the same period (that would just repeat
// the same problem twice).
export function evaluateSpendingPaceRecommendation(input: SpendingPaceForRecommendation): Recommendation | null {
  if (input.investmentTarget <= 0) {
    return null;
  }
  if (input.daysElapsed < SPENDING_PACE_MIN_DAYS_ELAPSED) {
    return null;
  }
  if (input.projectedInvestment < input.investmentTarget) {
    // Already covered by GOAL_AT_RISK.
    return null;
  }
  if (input.extrapolatedInvestment < input.investmentTarget) {
    const projectedPercent = round2((input.extrapolatedInvestment / input.investmentTarget) * 100);
    return {
      type: 'SPENDING_PACE_WARNING',
      severity: 'warning',
      title: 'Spending pace may affect your investment goal',
      description: `At the current spending pace, projected investment would cover ${projectedPercent}% of the monthly investment target by the end of the period.`,
    };
  }

  return null;
}

export function buildSafeToSpendRecommendation(): Recommendation {
  return {
    type: 'SAFE_TO_SPEND',
    severity: 'info',
    title: 'On track',
    description: 'No budget or goal issues detected for the current period.',
  };
}

export interface SafeToSpendEligibility {
  existingRecommendations: Recommendation[];
  confidence: ConfidenceLevel;
  safeSpendingLimit: number;
}

// The absence of problems does not automatically mean SAFE_TO_SPEND: there
// must also be enough context (confidence) and actual room to spend.
export function shouldIncludeSafeToSpend(params: SafeToSpendEligibility): boolean {
  if (params.confidence === 'low') {
    return false;
  }
  if (params.safeSpendingLimit <= 0) {
    return false;
  }
  const hasIssue = params.existingRecommendations.some((r) => r.severity === 'warning' || r.severity === 'critical');
  return !hasIssue;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
