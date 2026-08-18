// Mirrors backend/src/application/contracts/planning.contracts.ts and
// domain/planning/projection.calculator.ts. Projections are always
// calculated live by the backend — never stored, never computed here.
import { BudgetStatus } from './budget.model';

export interface PlanningPeriod {
  month: number;
  year: number;
}

export type ConfidenceLevel = 'low' | 'medium' | 'high';

export interface CategoryProjection {
  categoryId: string;
  limitAmount: number;
  consumedAmount: number;
  remainingAmount: number;
  utilization: number;
  status: BudgetStatus;
}

export interface ProjectionResult {
  period: PlanningPeriod;
  monthlyIncome: number;
  investmentTarget: number;
  totalSpent: number;
  remainingBalance: number;
  projectedInvestment: number;
  categories: CategoryProjection[];
}

export interface SafeToSpendResult {
  period: PlanningPeriod;
  safeSpendingLimit: number;
  projectedInvestment: number;
  projectedBalance: number;
  confidence: ConfidenceLevel;
}
