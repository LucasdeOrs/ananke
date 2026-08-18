import { Injectable, computed, inject, signal } from '@angular/core';
import { ApiService } from '../../../core/api/api.service';
import { ApiError, CreateGoalRequest, Goal, GoalListResult, UpdateGoalRequest } from '../../../core/models';

export interface GoalPeriod {
  month: number;
  year: number;
}

function currentPeriod(): GoalPeriod {
  const now = new Date();
  return { month: now.getMonth() + 1, year: now.getFullYear() };
}

// Feature-scoped (NOT providedIn: 'root'), provided by GoalsPageComponent so
// it resets on navigation away — same pattern as BudgetStore, including the
// period-filter shape (`load()` with no argument reloads the currently
// selected period; with an argument, switches it and reloads).
//
// Simpler than CategoryStore in one respect: nothing else in the app reads
// goal data (no dropdown, no cache, no other feature depends on it), so
// there is no CategoriesService-style shared cache to refresh() after a
// mutation — this store's own `goals` signal is the only place goal data
// lives.
@Injectable()
export class GoalStore {
  private readonly api = inject(ApiService);

  private readonly _goals = signal<Goal[]>([]);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);
  private readonly _filter = signal<GoalPeriod>(currentPeriod());

  private readonly _saving = signal(false);
  private readonly _saveError = signal<ApiError | null>(null);

  private readonly _deletingId = signal<string | null>(null);
  private readonly _deleteError = signal<string | null>(null);

  readonly goals = this._goals.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly filter = this._filter.asReadonly();

  readonly saving = this._saving.asReadonly();
  readonly saveError = this._saveError.asReadonly();

  readonly deletingId = this._deletingId.asReadonly();
  readonly deleteError = this._deleteError.asReadonly();

  readonly isEmpty = computed(() => !this._loading() && this._goals().length === 0);

  // With no argument, reloads whatever period is currently selected
  // (current period on the very first call). With an argument, switches the
  // selected period and loads that instead.
  load(filter?: GoalPeriod): void {
    const nextFilter = filter ?? this._filter();
    this._filter.set(nextFilter);
    this._loading.set(true);
    this._error.set(null);

    this.api.get<GoalListResult>('/goals', { params: { ...nextFilter } }).subscribe({
      next: (result) => {
        this._goals.set(result.data.goals);
        this._loading.set(false);
      },
      error: (error: ApiError) => {
        this._error.set(error.friendlyMessage);
        this._loading.set(false);
      },
    });
  }

  // Reloads the currently selected period — used after a successful
  // mutation, same convention as BudgetStore.refresh().
  refresh(): void {
    this.load(this._filter());
  }

  create(request: CreateGoalRequest): void {
    this._saving.set(true);
    this._saveError.set(null);

    this.api.post<Goal>('/goals', request).subscribe({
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

  update(goalId: string, request: UpdateGoalRequest): void {
    this._saving.set(true);
    this._saveError.set(null);

    this.api.put<Goal>(`/goals/${goalId}`, request).subscribe({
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

  delete(goalId: string): void {
    this._deletingId.set(goalId);
    this._deleteError.set(null);

    this.api.delete<null>(`/goals/${goalId}`).subscribe({
      next: () => {
        this._deletingId.set(null);
        this.refresh();
      },
      error: (error: ApiError) => {
        this._deleteError.set(error.friendlyMessage);
        this._deletingId.set(null);
      },
    });
  }
}
