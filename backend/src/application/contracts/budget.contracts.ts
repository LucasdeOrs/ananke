import { Budget } from '../../domain/budget/budget.entity';
import { BudgetConsumption, BudgetStatus } from '../../domain/budget/budget-consumption.calculator';

// Matches docs/Service-contracts.md "Budget Management Contract", extended
// with a create operation approved for this Phase 1 iteration (the original
// API-specification.md only documented GET/PUT).
export interface CreateBudgetRequest {
  categoryId: string;
  limitAmount: number;
  planningMonth?: number;
  planningYear?: number;
}

export interface UpdateBudgetRequest {
  limitAmount: number;
}

export interface ListBudgetsFilter {
  month?: number;
  year?: number;
  categoryId?: string;
}

export interface BudgetView {
  id: string;
  categoryId: string;
  planningMonth: number;
  planningYear: number;
  limitAmount: number;
  consumedAmount: number;
  remainingAmount: number;
  utilization: number;
  status: BudgetStatus;
}

export interface BudgetResult {
  budgets: BudgetView[];
  totalBudget: number;
  remainingBudget: number;
  utilization: number;
}

// Shared mapper — used by BudgetManagementCapability and by
// ExpenseManagementCapability (to populate ExpenseResult.updatedBudget) so
// both surfaces describe a budget the exact same way.
export function toBudgetView(budget: Budget, consumption: BudgetConsumption): BudgetView {
  return {
    id: budget.id,
    categoryId: budget.categoryId,
    planningMonth: budget.planningMonth,
    planningYear: budget.planningYear,
    limitAmount: budget.limitAmount.value,
    consumedAmount: consumption.consumedAmount,
    remainingAmount: consumption.remainingAmount,
    utilization: consumption.utilization,
    status: consumption.status,
  };
}
