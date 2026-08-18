import { Injectable, computed, inject, signal } from '@angular/core';
import { ApiService } from '../../../core/api/api.service';
import {
  ApiError,
  BudgetList,
  Expense,
  ExpenseListResult,
  ProjectionResult,
  Recommendation,
  SafeToSpendResult,
} from '../../../core/models';

const RECENT_EXPENSES_LIMIT = 5;

// Feature-scoped state (NOT providedIn: 'root' — same pattern as
// ExpenseStore), provided by DashboardPageComponent so it resets when the
// user navigates away. Models 4 independent resources, each with its own
// (data, loading, error) — a failure in one must never affect the others,
// so refresh() fires 4 separate subscriptions rather than combining them
// (e.g. via forkJoin, which would need per-arm catchError to get the same
// isolation, for no benefit over just keeping them separate). Deliberately
// not generalized into a shared Resource<T> helper — four explicit, near-
// identical blocks read easier than an abstraction built for exactly one
// caller.
@Injectable()
export class DashboardStore {
  private readonly api = inject(ApiService);

  private readonly _summary = signal<ProjectionResult | null>(null);
  private readonly _summaryLoading = signal(false);
  private readonly _summaryError = signal<string | null>(null);
  private readonly _summaryRecommendations = signal<Recommendation[]>([]);

  private readonly _safeToSpend = signal<SafeToSpendResult | null>(null);
  private readonly _safeToSpendLoading = signal(false);
  private readonly _safeToSpendError = signal<string | null>(null);
  private readonly _safeToSpendRecommendations = signal<Recommendation[]>([]);

  private readonly _budgets = signal<BudgetList | null>(null);
  private readonly _budgetsLoading = signal(false);
  private readonly _budgetsError = signal<string | null>(null);
  private readonly _budgetsRecommendations = signal<Recommendation[]>([]);

  private readonly _recentExpenses = signal<Expense[]>([]);
  private readonly _recentExpensesLoading = signal(false);
  private readonly _recentExpensesError = signal<string | null>(null);

  readonly summary = this._summary.asReadonly();
  readonly summaryLoading = this._summaryLoading.asReadonly();
  readonly summaryError = this._summaryError.asReadonly();

  readonly safeToSpend = this._safeToSpend.asReadonly();
  readonly safeToSpendLoading = this._safeToSpendLoading.asReadonly();
  readonly safeToSpendError = this._safeToSpendError.asReadonly();

  readonly budgets = this._budgets.asReadonly();
  readonly budgetsLoading = this._budgetsLoading.asReadonly();
  readonly budgetsError = this._budgetsError.asReadonly();

  readonly recentExpenses = this._recentExpenses.asReadonly();
  readonly recentExpensesLoading = this._recentExpensesLoading.asReadonly();
  readonly recentExpensesError = this._recentExpensesError.asReadonly();

  // Union of the recommendations from all 3 resources that can carry them
  // (/expenses generates none). Deduplicated by type+categoryId: the same
  // category can independently trigger BUDGET_WARNING from both
  // /planning/projection and /budgets, since each is computed separately.
  readonly recommendations = computed(() => {
    const combined = [
      ...this._summaryRecommendations(),
      ...this._safeToSpendRecommendations(),
      ...this._budgetsRecommendations(),
    ];
    const seen = new Set<string>();
    return combined.filter((rec) => {
      const key = `${rec.type}-${rec.categoryId ?? ''}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  });

  refresh(): void {
    this.loadSummary();
    this.loadSafeToSpend();
    this.loadBudgets();
    this.loadRecentExpenses();
  }

  retrySummary(): void {
    this.loadSummary();
  }

  retrySafeToSpend(): void {
    this.loadSafeToSpend();
  }

  retryBudgets(): void {
    this.loadBudgets();
  }

  retryRecentExpenses(): void {
    this.loadRecentExpenses();
  }

  private loadSummary(): void {
    this._summaryLoading.set(true);
    this._summaryError.set(null);

    this.api.get<ProjectionResult>('/planning/projection').subscribe({
      next: (result) => {
        this._summary.set(result.data);
        this._summaryRecommendations.set(result.recommendations);
        this._summaryLoading.set(false);
      },
      error: (error: ApiError) => {
        this._summaryError.set(error.friendlyMessage);
        this._summaryLoading.set(false);
      },
    });
  }

  private loadSafeToSpend(): void {
    this._safeToSpendLoading.set(true);
    this._safeToSpendError.set(null);

    this.api.get<SafeToSpendResult>('/planning/safe-to-spend').subscribe({
      next: (result) => {
        this._safeToSpend.set(result.data);
        this._safeToSpendRecommendations.set(result.recommendations);
        this._safeToSpendLoading.set(false);
      },
      error: (error: ApiError) => {
        this._safeToSpendError.set(error.friendlyMessage);
        this._safeToSpendLoading.set(false);
      },
    });
  }

  private loadBudgets(): void {
    this._budgetsLoading.set(true);
    this._budgetsError.set(null);

    this.api.get<BudgetList>('/budgets').subscribe({
      next: (result) => {
        this._budgets.set(result.data);
        this._budgetsRecommendations.set(result.recommendations);
        this._budgetsLoading.set(false);
      },
      error: (error: ApiError) => {
        this._budgetsError.set(error.friendlyMessage);
        this._budgetsLoading.set(false);
      },
    });
  }

  private loadRecentExpenses(): void {
    this._recentExpensesLoading.set(true);
    this._recentExpensesError.set(null);

    this.api.get<ExpenseListResult>('/expenses', { params: { limit: RECENT_EXPENSES_LIMIT } }).subscribe({
      next: (result) => {
        this._recentExpenses.set(result.data.items);
        this._recentExpensesLoading.set(false);
      },
      error: (error: ApiError) => {
        this._recentExpensesError.set(error.friendlyMessage);
        this._recentExpensesLoading.set(false);
      },
    });
  }
}
