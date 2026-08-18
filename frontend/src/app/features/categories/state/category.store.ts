import { Injectable, computed, inject, signal } from '@angular/core';
import { ApiService } from '../../../core/api/api.service';
import { ApiError, Category, CategoryListResult, CreateCategoryRequest, UpdateCategoryRequest } from '../../../core/models';
import { CategoriesService } from '../../../core/services/categories.service';

// Feature-scoped (NOT providedIn: 'root'), provided by CategoriesPageComponent
// so it resets on navigation away — same pattern as ExpenseStore/BudgetStore.
// Calls ApiService directly, no intermediate category.service.ts.
//
// Three independent concerns, each with its own state, same reasoning as
// ExpenseStore: listing (`categories`/`loading`/`error`), saving
// (`saving`/`saveError`, shared by create and update), and deleting
// (`deletingId`/`deleteError`) never share a loading/error pair.
//
// `deleteError` keeps the full ApiError (not just a friendly string, unlike
// ExpenseStore.delete()) — CATEGORY_IN_USE and CATEGORY_IS_DEFAULT need
// visibly different messages, and `friendlyMessage` is generic per HTTP
// status (422 for both), not per error code; the backend's own `message`
// text is already specific and user-appropriate for both.
//
// This store owns only the page's own list request/response — it is not a
// second cache of category data. CategoriesService (core/services/) remains
// the single app-wide read cache; after every successful mutation here, it
// is told to refresh() so every other feature (Expense/Budget forms, etc.)
// sees the change through the signal they already inject.
@Injectable()
export class CategoryStore {
  private readonly api = inject(ApiService);
  private readonly categoriesService = inject(CategoriesService);

  private readonly _categories = signal<Category[]>([]);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);

  private readonly _saving = signal(false);
  private readonly _saveError = signal<ApiError | null>(null);

  private readonly _deletingId = signal<string | null>(null);
  private readonly _deleteError = signal<ApiError | null>(null);

  readonly categories = this._categories.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  readonly saving = this._saving.asReadonly();
  readonly saveError = this._saveError.asReadonly();

  readonly deletingId = this._deletingId.asReadonly();
  readonly deleteError = this._deleteError.asReadonly();

  readonly isEmpty = computed(() => !this._loading() && this._categories().length === 0);

  load(): void {
    this._loading.set(true);
    this._error.set(null);

    this.api.get<CategoryListResult>('/categories').subscribe({
      next: (result) => {
        this._categories.set(result.data.categories);
        this._loading.set(false);
      },
      error: (error: ApiError) => {
        this._error.set(error.friendlyMessage);
        this._loading.set(false);
      },
    });
  }

  create(request: CreateCategoryRequest): void {
    this._saving.set(true);
    this._saveError.set(null);

    this.api.post<Category>('/categories', request).subscribe({
      next: () => {
        this._saving.set(false);
        this.load();
        this.categoriesService.refresh();
      },
      error: (error: ApiError) => {
        this._saveError.set(error);
        this._saving.set(false);
      },
    });
  }

  update(categoryId: string, request: UpdateCategoryRequest): void {
    this._saving.set(true);
    this._saveError.set(null);

    this.api.put<Category>(`/categories/${categoryId}`, request).subscribe({
      next: () => {
        this._saving.set(false);
        this.load();
        this.categoriesService.refresh();
      },
      error: (error: ApiError) => {
        this._saveError.set(error);
        this._saving.set(false);
      },
    });
  }

  delete(categoryId: string): void {
    this._deletingId.set(categoryId);
    this._deleteError.set(null);

    this.api.delete<null>(`/categories/${categoryId}`).subscribe({
      next: () => {
        this._deletingId.set(null);
        this.load();
        this.categoriesService.refresh();
      },
      error: (error: ApiError) => {
        this._deleteError.set(error);
        this._deletingId.set(null);
      },
    });
  }
}
