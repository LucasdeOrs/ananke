import { Expense } from './expense.entity';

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

export interface ExpenseAmountFilter {
  categoryId: string;
  month: number;
  year: number;
}

// Every method here operates on active expenses only (deletedAt IS NULL).
// Soft-deleted expenses are historical and never returned through this port.
export interface ExpenseRepository {
  save(expense: Expense): Promise<Expense>;
  update(expense: Expense): Promise<Expense>;
  findById(id: string, userId: string): Promise<Expense | null>;
  list(userId: string, filter: ExpenseListFilter): Promise<ExpenseListResult>;
  // Sum of active expense amounts for a category/period — the only input
  // Budget consumption is allowed to be calculated from (docs/Domain-model.md).
  sumActiveAmount(userId: string, filter: ExpenseAmountFilter): Promise<number>;
  // Sum of active expense amounts across ALL categories for a period — used
  // by Financial Planning, since total spending includes categories that
  // don't have a budget defined yet.
  sumActiveAmountForPeriod(userId: string, month: number, year: number): Promise<number>;
  // Batched form of sumActiveAmount for multiple categories in one round
  // trip (single grouped aggregate instead of one query per category) —
  // callers with more than one budget/category to price for the same period
  // must use this instead of looping sumActiveAmount. Categories with no
  // matching expenses are present in the result with amount 0.
  sumActiveAmountsByCategories(
    userId: string,
    categoryIds: string[],
    month: number,
    year: number,
  ): Promise<Record<string, number>>;
  // Deliberately NOT "active only" — a soft-deleted occurrence must still
  // count as "already materialized" so it never reappears when the same
  // period is requested again (approved Phase 3.4 decision). Returns the
  // subset of `recurringExpenseIds` that already have an Expense row
  // (any deletedAt state) for the given period.
  findMaterializedRecurringExpenseIds(
    userId: string,
    recurringExpenseIds: string[],
    month: number,
    year: number,
  ): Promise<Set<string>>;
  // Bulk-inserts materialized occurrences idempotently under concurrent
  // requests via the DB-level @@unique([recurringExpenseId, occurrenceDate])
  // constraint + skipDuplicates — never an app-level if(!exists)create().
  createManyMaterialized(expenses: Expense[]): Promise<void>;
  // Arbitrary [start, end) date range, not just a calendar month — added for
  // Financial Insights' weekly view (Phase 3.6), the first thing in this
  // domain that isn't month/year-scoped. `end` is exclusive, same convention
  // as every month-based method above.
  sumActiveAmountForDateRange(userId: string, start: Date, end: Date): Promise<number>;
  sumActiveAmountsByCategoriesForDateRange(
    userId: string,
    categoryIds: string[],
    start: Date,
    end: Date,
  ): Promise<Record<string, number>>;
  // All-time (not period-scoped) — "have I seen this merchant before, and
  // what category did I usually put it in" is inherently a whole-history
  // question, not a monthly one. Case-insensitive exact match on `merchant`
  // (no fuzzy matching) — added for Better Categorization (Phase 3.7).
  countActiveByMerchantAndCategory(userId: string, merchant: string): Promise<Record<string, number>>;
}
