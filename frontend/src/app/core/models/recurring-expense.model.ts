// Mirrors GET/POST/PUT/DELETE /api/v1/recurring-expenses (Phase 3.4 — Phase 2
// of docs/Product-roadmap.md). This is the template only — occurrences are
// materialized lazily on the backend as real Expense rows and are read
// through the existing Expense model, never through this one. `frequency`
// is a free-form string (only "monthly" is currently supported by the
// backend) and, along with `startDate`, is immutable after creation.
export interface RecurringExpense {
  id: string;
  categoryId: string;
  description: string;
  merchant?: string;
  amount: number;
  frequency: string;
  startDate: string;
  endDate?: string;
}

export interface RecurringExpenseListResult {
  recurringExpenses: RecurringExpense[];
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

// frequency/startDate are never accepted here — immutable after creation
// (approved Phase 3.4 decision).
export interface UpdateRecurringExpenseRequest {
  categoryId?: string;
  description?: string;
  amount?: number;
  merchant?: string;
  endDate?: string;
}
