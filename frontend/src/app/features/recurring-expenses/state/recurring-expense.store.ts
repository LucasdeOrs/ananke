import { Injectable, computed, inject, signal } from '@angular/core';
import { ApiService } from '../../../core/api/api.service';
import {
  ApiError,
  CreateRecurringExpenseRequest,
  RecurringExpense,
  RecurringExpenseListResult,
  UpdateRecurringExpenseRequest,
} from '../../../core/models';

// Feature-scoped (NOT providedIn: 'root'), provided by
// RecurringExpensesPageComponent so it resets on navigation away — same
// pattern as GoalStore, minus the period filter: GET /recurring-expenses has
// no filter/pagination (templates are few by nature, approved Phase 3.4
// spec), so `load()` takes no argument and there is no `filter` signal.
@Injectable()
export class RecurringExpenseStore {
  private readonly api = inject(ApiService);

  private readonly _recurringExpenses = signal<RecurringExpense[]>([]);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);

  private readonly _saving = signal(false);
  private readonly _saveError = signal<ApiError | null>(null);

  private readonly _deletingId = signal<string | null>(null);
  private readonly _deleteError = signal<string | null>(null);

  readonly recurringExpenses = this._recurringExpenses.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  readonly saving = this._saving.asReadonly();
  readonly saveError = this._saveError.asReadonly();

  readonly deletingId = this._deletingId.asReadonly();
  readonly deleteError = this._deleteError.asReadonly();

  readonly isEmpty = computed(() => !this._loading() && this._recurringExpenses().length === 0);

  load(): void {
    this._loading.set(true);
    this._error.set(null);

    this.api.get<RecurringExpenseListResult>('/recurring-expenses').subscribe({
      next: (result) => {
        this._recurringExpenses.set(result.data.recurringExpenses);
        this._loading.set(false);
      },
      error: (error: ApiError) => {
        this._error.set(error.friendlyMessage);
        this._loading.set(false);
      },
    });
  }

  refresh(): void {
    this.load();
  }

  create(request: CreateRecurringExpenseRequest): void {
    this._saving.set(true);
    this._saveError.set(null);

    this.api.post<RecurringExpense>('/recurring-expenses', request).subscribe({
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

  update(id: string, request: UpdateRecurringExpenseRequest): void {
    this._saving.set(true);
    this._saveError.set(null);

    this.api.put<RecurringExpense>(`/recurring-expenses/${id}`, request).subscribe({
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

  delete(id: string): void {
    this._deletingId.set(id);
    this._deleteError.set(null);

    this.api.delete<null>(`/recurring-expenses/${id}`).subscribe({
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
