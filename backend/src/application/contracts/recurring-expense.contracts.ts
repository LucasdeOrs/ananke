import { RecurringExpense } from '../../domain/recurring-expense/recurring-expense.entity';

// Phase 3.4 — CRUD for the recurring expense template. Occurrences are
// materialized as regular Expense rows (see
// RecurringExpenseMaterializationService) and are read through the
// existing Expense contracts, never through this one.
export interface RecurringExpenseView {
  id: string;
  categoryId: string;
  description: string;
  merchant?: string;
  amount: number;
  frequency: string;
  startDate: string;
  endDate?: string;
}

export interface ListRecurringExpensesResult {
  recurringExpenses: RecurringExpenseView[];
}

export interface CreateRecurringExpenseRequest {
  categoryId: string;
  description: string;
  amount: number;
  frequency: string;
  startDate: string;
  merchant?: string;
  endDate?: string;
}

// frequency/startDate are immutable after creation (approved Phase 3.4
// decision) — never accepted here.
export interface UpdateRecurringExpenseRequest {
  categoryId?: string;
  description?: string;
  amount?: number;
  merchant?: string;
  endDate?: string;
}

export function toRecurringExpenseView(recurringExpense: RecurringExpense): RecurringExpenseView {
  return {
    id: recurringExpense.id,
    categoryId: recurringExpense.categoryId,
    description: recurringExpense.description,
    merchant: recurringExpense.merchant,
    amount: recurringExpense.amount.value,
    frequency: recurringExpense.frequency,
    startDate: recurringExpense.startDate.toISOString(),
    endDate: recurringExpense.endDate?.toISOString(),
  };
}
