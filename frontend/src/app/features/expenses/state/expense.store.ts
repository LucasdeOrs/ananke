import { Injectable, computed, inject, signal } from '@angular/core';
import { ApiService } from '../../../core/api/api.service';
import {
  ApiError,
  CreateExpenseRequest,
  Expense,
  ExpenseListFilter,
  ExpenseListResult,
  ExpenseResult,
  UpdateExpenseRequest,
} from '../../../core/models';

const PAGE_SIZE = 20;

// Reference implementation for the feature-state pattern: a plain
// `@Injectable()` (NOT `providedIn: 'root'`) meant to be provided by the
// feature's route/component, so its state is scoped to that feature and
// resets when the user navigates away — not an app-wide singleton.
//
// Four independent concerns, each with its own state, on purpose: listing
// (`expenses`/`total`/`loading`/`error`), creating/editing
// (`saving`/`saveError`), and deleting (`deletingId`/`deleteError`) never
// share a loading/error pair — a failed delete must not make the whole list
// look broken, and submitting the form must not flip the list into a
// loading spinner.
@Injectable()
export class ExpenseStore {
  private readonly api = inject(ApiService);

  private readonly _expenses = signal<Expense[]>([]);
  private readonly _total = signal(0);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);
  private readonly _filter = signal<ExpenseListFilter>({ limit: PAGE_SIZE, offset: 0 });

  private readonly _saving = signal(false);
  private readonly _saveError = signal<ApiError | null>(null);

  private readonly _deletingId = signal<string | null>(null);
  private readonly _deleteError = signal<string | null>(null);

  readonly expenses = this._expenses.asReadonly();
  readonly total = this._total.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly filter = this._filter.asReadonly();

  readonly saving = this._saving.asReadonly();
  readonly saveError = this._saveError.asReadonly();

  readonly deletingId = this._deletingId.asReadonly();
  readonly deleteError = this._deleteError.asReadonly();

  readonly isEmpty = computed(() => !this._loading() && this._expenses().length === 0);
  readonly hasMore = computed(() => this._expenses().length < this._total());

  // Replaces the list from offset 0 — the entry point for the initial load
  // and for every filter change. `limit`/`offset` are always forced here
  // (applied after the spread) so a caller can never accidentally carry
  // over a stale offset from a previous loadMore().
  load(filter?: Pick<ExpenseListFilter, 'month' | 'year' | 'categoryId'>): void {
    const nextFilter: ExpenseListFilter = { ...filter, limit: PAGE_SIZE, offset: 0 };
    this._filter.set(nextFilter);
    this.fetch(nextFilter, { append: false });
  }

  // Appends the next page to the existing list, keeping the current
  // category/period filter, advancing offset by however many items are
  // already loaded.
  loadMore(): void {
    if (this._loading() || !this.hasMore()) {
      return;
    }
    const nextFilter: ExpenseListFilter = { ...this._filter(), offset: this._expenses().length };
    this._filter.set(nextFilter);
    this.fetch(nextFilter, { append: true });
  }

  // Reloads the current filter from offset 0 — called after every
  // successful mutation, since a create/update/delete can change which
  // items belong on the first page (e.g. a new expense may now be the most
  // recent one).
  refresh(): void {
    this.load(this._filter());
  }

  // One fresh Idempotency-Key per call, scoped to this single POST — if the
  // browser/network layer retries that same request, the key travels with
  // every attempt unchanged, so the backend's IdempotencyStore (24h TTL,
  // scoped per user) returns the cached result instead of registering the
  // expense twice. A later, independent call to create() (e.g. the user
  // resubmitting after a failed attempt) runs this line again and gets a
  // new key — nothing here holds a key past the lifetime of one call.
  create(request: CreateExpenseRequest): void {
    this._saving.set(true);
    this._saveError.set(null);

    this.api.post<ExpenseResult>('/expenses', request, { headers: { 'Idempotency-Key': crypto.randomUUID() } }).subscribe({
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

  update(expenseId: string, request: UpdateExpenseRequest): void {
    this._saving.set(true);
    this._saveError.set(null);

    this.api.put<ExpenseResult>(`/expenses/${expenseId}`, request).subscribe({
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

  delete(expenseId: string): void {
    this._deletingId.set(expenseId);
    this._deleteError.set(null);

    this.api.delete<null>(`/expenses/${expenseId}`).subscribe({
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

  private fetch(filter: ExpenseListFilter, options: { append: boolean }): void {
    this._loading.set(true);
    this._error.set(null);

    this.api.get<ExpenseListResult>('/expenses', { params: { ...filter } }).subscribe({
      next: (result) => {
        this._expenses.set(options.append ? [...this._expenses(), ...result.data.items] : result.data.items);
        this._total.set(result.data.total);
        this._loading.set(false);
      },
      error: (error: ApiError) => {
        this._error.set(error.friendlyMessage);
        this._loading.set(false);
      },
    });
  }
}
