import { BudgetStatus, calculateBudgetConsumption } from '../budget/budget-consumption.calculator';

export type ConfidenceLevel = 'low' | 'medium' | 'high';

export interface CategoryProjection {
  categoryId: string;
  limitAmount: number;
  consumedAmount: number;
  remainingAmount: number;
  utilization: number;
  status: BudgetStatus;
}

export interface Projection {
  monthlyIncome: number;
  // The user's monthly investment target amount (FinancialProfile.investmentGoal).
  investmentTarget: number;
  totalSpent: number;
  remainingBalance: number;
  // Investment potential based on the remaining balance — not a decision or
  // a commitment, just what could be invested if nothing else changes.
  // Floored at 0: a shortfall is not "negative investment potential".
  projectedInvestment: number;
  safeSpendingLimit: number;
  confidence: ConfidenceLevel;
  categories: CategoryProjection[];
}

export interface CategoryConsumptionInput {
  categoryId: string;
  limitAmount: number;
  consumedAmount: number;
}

export interface CalculateProjectionInput {
  monthlyIncome: number;
  investmentTarget: number;
  totalSpent: number;
  categoryConsumptions: CategoryConsumptionInput[];
}

// Pure calculation — no persistence, no I/O (docs/Domain-model.md:
// "Projection is always calculated. Projection is never stored permanently.").
export function calculateProjection(input: CalculateProjectionInput): Projection {
  const remainingBalance = input.monthlyIncome - input.totalSpent;
  const projectedInvestment = Math.max(0, remainingBalance);
  const safeSpendingLimit = Math.max(0, input.monthlyIncome - input.totalSpent - input.investmentTarget);

  const categories: CategoryProjection[] = input.categoryConsumptions.map((c) => ({
    categoryId: c.categoryId,
    ...calculateBudgetConsumption(c.limitAmount, c.consumedAmount),
  }));

  return {
    monthlyIncome: input.monthlyIncome,
    investmentTarget: input.investmentTarget,
    totalSpent: input.totalSpent,
    remainingBalance,
    projectedInvestment,
    safeSpendingLimit,
    confidence: deriveConfidence(input.monthlyIncome, categories.length),
    categories,
  };
}

function deriveConfidence(monthlyIncome: number, budgetCount: number): ConfidenceLevel {
  if (monthlyIncome <= 0) {
    return 'low';
  }
  if (budgetCount === 0) {
    return 'medium';
  }
  return 'high';
}
