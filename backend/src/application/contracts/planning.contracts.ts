import { CategoryProjection, ConfidenceLevel, Projection } from '../../domain/planning/projection.calculator';

export interface PlanningPeriod {
  month: number;
  year: number;
}

// GET /api/v1/planning/projection
// `warnings: string[]` (a stopgap from before the Recommendation Engine
// existed) has been removed — structured recommendations now surface at the
// top level of the response envelope (see common/with-recommendations.ts).
export interface ProjectionResult {
  period: PlanningPeriod;
  monthlyIncome: number;
  investmentTarget: number;
  totalSpent: number;
  remainingBalance: number;
  projectedInvestment: number;
  categories: CategoryProjection[];
}

// GET /api/v1/planning/safe-to-spend — mirrors docs/Service-contracts.md
// "Financial Planning Contract" PlanningResult field names exactly.
export interface SafeToSpendResult {
  period: PlanningPeriod;
  safeSpendingLimit: number;
  projectedInvestment: number;
  projectedBalance: number;
  confidence: ConfidenceLevel;
}

// Shared mapper — used by FinancialPlanningCapability (GET /planning/projection)
// and by ExpenseManagementCapability (to populate ExpenseResult.updatedProjection)
// so both surfaces describe a projection the exact same way.
export function toProjectionResult(period: PlanningPeriod, projection: Projection): ProjectionResult {
  return {
    period,
    monthlyIncome: projection.monthlyIncome,
    investmentTarget: projection.investmentTarget,
    totalSpent: projection.totalSpent,
    remainingBalance: projection.remainingBalance,
    projectedInvestment: projection.projectedInvestment,
    categories: projection.categories,
  };
}
