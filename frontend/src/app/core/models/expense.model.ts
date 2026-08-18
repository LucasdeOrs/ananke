import { Budget } from './budget.model';
import { ProjectionResult } from './planning.model';

// Mirrors backend/src/application/contracts/expense.contracts.ts.
export interface Expense {
  id: string;
  description: string;
  amount: number;
  categoryId: string;
  merchant?: string;
  paymentMethod?: string;
  occurredAt: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateExpenseRequest {
  description: string;
  amount: number;
  categoryId: string;
  merchant?: string;
  paymentMethod?: string;
  occurredAt: string;
  notes?: string;
}

export type UpdateExpenseRequest = Partial<CreateExpenseRequest>;

// POST/PUT /expenses response shape — updatedBudget is null when no budget
// exists for the expense's category/period; both fields are recalculated
// from the expense's own occurredAt period, not "today".
export interface ExpenseResult {
  expense: Expense;
  updatedBudget: Budget | null;
  updatedProjection: ProjectionResult;
}

export interface ExpenseListFilter {
  month?: number;
  year?: number;
  categoryId?: string;
  limit?: number;
  offset?: number;
}

export interface ExpenseListResult {
  items: Expense[];
  total: number;
}
