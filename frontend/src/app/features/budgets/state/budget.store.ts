import { Injectable, computed, inject, signal } from '@angular/core';
import { ApiService } from '../../../core/api/api.service';
import { ApiError, Budget, BudgetList, CreateBudgetRequest, Recommendation, UpdateBudgetRequest } from '../../../core/models';

export interface BudgetPeriod {
  month: number;
  year: number;
}

function currentPeriod(): BudgetPeriod {
  const now = new Date();
  return { month: now.getMonth() + 1, year: now.getFullYear() };
}

// Feature-scoped (NOT providedIn: 'root'), same pattern as ExpenseStore —
// provided by BudgetsPageComponent so it resets on navigation away.
//
// Unlike ExpenseStore, `load()` defaults internally to the current period
// when called with no argument: GET /budgets has no "all periods" mode (the
// backend always resolves month/year, defaulting server-side too), so
// there's no meaningful "empty filter" state to preserve here the way
// Expenses' all-time listing is meaningful.
//
// Two independent state groups: listing (`budgets`/aggregates/`loading`/
// `error`/`filter`) and saving (`saving`/`saveError`, shared by create and
// update — only one dialog can be open at a time). No `deletingId` group —
// Budgets has no delete endpoint. No pagination state — GET /budgets has no
// limit/offset and returns the whole period in one response.
@Injectable()
export class BudgetStore {
  private readonly api = inject(ApiService);

  private readonly _budgets = signal<Budget[]>([]);
  private readonly _totalBudget = signal(0);
  private readonly _remainingBudget = signal(0);
  private readonly _utilization = signal(0);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);
  private readonly _filter = signal<BudgetPeriod>(currentPeriod());
  private readonly _recommendations = signal<Recommendation[]>([]);

  private readonly _saving = signal(false);
  private readonly _saveError = signal<ApiError | null>(null);

  readonly budgets = this._budgets.asReadonly();
  readonly totalBudget = this._totalBudget.asReadonly();
  readonly remainingBudget = this._remainingBudget.asReadonly();
  readonly utilization = this._utilization.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly filter = this._filter.asReadonly();
  readonly recommendations = this._recommendations.asReadonly();

  readonly saving = this._saving.asReadonly();
  readonly saveError = this._saveError.asReadonly();

  readonly isEmpty = computed(() => !this._loading() && this._budgets().length === 0);

  // With no argument, reloads whatever period is currently selected
  // (current period on the very first call). With an argument, switches
  // the selected period and loads that instead.
  load(filter?: BudgetPeriod): void {
    const nextFilter = filter ?? this._filter();
    this._filter.set(nextFilter);
    this._loading.set(true);
    this._error.set(null);

    this.api.get<BudgetList>('/budgets', { params: { ...nextFilter } }).subscribe({
      next: (result) => {
        this._budgets.set(result.data.budgets);
        this._totalBudget.set(result.data.totalBudget);
        this._remainingBudget.set(result.data.remainingBudget);
        this._utilization.set(result.data.utilization);
        this._recommendations.set(result.recommendations);
        this._loading.set(false);
      },
      error: (error: ApiError) => {
        this._error.set(error.friendlyMessage);
        this._loading.set(false);
      },
    });
  }

  // Reloads the currently selected period — used after a successful
  // mutation. Deliberately does NOT switch `filter`, even if the mutation
  // just created a budget for a different period: the page keeps showing
  // whatever period the user had selected (approved Phase 2.4 behavior).
  refresh(): void {
    this.load(this._filter());
  }

  create(request: CreateBudgetRequest): void {
    this._saving.set(true);
    this._saveError.set(null);

    this.api.post<Budget>('/budgets', request).subscribe({
      next: () => {
        this._saving.set(false);
        this.refresh();
      },
      error: (error: ApiError) => {
        this._saveError.set(error);
        this._saving.set(false);
      },
    });
  }

  update(budgetId: string, request: UpdateBudgetRequest): void {
    this._saving.set(true);
    this._saveError.set(null);

    this.api.put<Budget>(`/budgets/${budgetId}`, request).subscribe({
      next: () => {
        this._saving.set(false);
        this.refresh();
      },
      error: (error: ApiError) => {
        this._saveError.set(error);
        this._saving.set(false);
      },
    });
  }
}
