// Mirrors the backend's BudgetView/BudgetResult
// (backend/src/application/contracts/budget.contracts.ts). `status` is
// always derived by the backend from live expense data — the frontend never
// computes it.
export type BudgetStatus = 'within_limit' | 'exceeded';

export interface Budget {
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

export interface BudgetList {
  budgets: Budget[];
  totalBudget: number;
  remainingBudget: number;
  utilization: number;
}

export interface CreateBudgetRequest {
  categoryId: string;
  limitAmount: number;
  planningMonth?: number;
  planningYear?: number;
}

export interface UpdateBudgetRequest {
  limitAmount: number;
}
