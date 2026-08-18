import { ExpenseListFilter } from '../../domain/expense/expense.repository';
import { BudgetView } from './budget.contracts';
import { ProjectionResult } from './planning.contracts';

// Matches docs/Service-contracts.md "Expense Management Contract".
export interface ExpenseRequest {
  description: string;
  amount: number;
  categoryId: string;
  merchant?: string;
  paymentMethod?: string;
  occurredAt: string;
  notes?: string;
}

export type UpdateExpenseRequest = Partial<ExpenseRequest>;

export interface ExpenseView {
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

export interface ExpenseResult {
  expense: ExpenseView;
  // The budget for the expense's own category/period, recalculated after the
  // write — null when no budget exists for that category/period (not every
  // category has one). Matches docs/Service-contracts.md "Expense Management
  // Contract" Output; both fields are always populated now that Budget
  // Management and Financial Planning exist.
  updatedBudget: BudgetView | null;
  updatedProjection: ProjectionResult;
}

export type { ExpenseListFilter };

export interface ListExpensesResult {
  items: ExpenseView[];
  total: number;
}
