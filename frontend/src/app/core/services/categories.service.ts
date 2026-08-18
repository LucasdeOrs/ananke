import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from '../api/api.service';
import { ApiError, Category, CategoryListResult } from '../models';

// One app-wide cache of category reference data — every feature that needs
// category names/ids reads from the same `categories` signal instead of
// keeping its own copy. Remains a read-only *cache*: it never gains
// create/update/delete methods itself (that logic lives in CategoryStore,
// features/categories/) — it only knows how to (re)fetch. load() is
// idempotent (safe to call from every feature that needs it); refresh()
// forces a fresh GET, called by CategoryStore after a mutation succeeds so
// every other injected consumer (Expense/Budget forms, etc.) sees the
// change through this same signal, without any of them needing to know a
// mutation happened elsewhere.
@Injectable({ providedIn: 'root' })
export class CategoriesService {
  private readonly api = inject(ApiService);

  private readonly _categories = signal<Category[]>([]);
  private readonly _loading = signal(false);
  private readonly _loaded = signal(false);
  private readonly _error = signal<string | null>(null);

  readonly categories = this._categories.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  load(): void {
    if (this._loaded() || this._loading()) {
      return;
    }
    this.fetch();
  }

  refresh(): void {
    if (this._loading()) {
      return;
    }
    this.fetch();
  }

  nameFor(categoryId: string): string {
    return this._categories().find((category) => category.id === categoryId)?.name ?? categoryId;
  }

  private fetch(): void {
    this._loading.set(true);
    this._error.set(null);

    this.api.get<CategoryListResult>('/categories').subscribe({
      next: (result) => {
        this._categories.set(result.data.categories);
        this._loaded.set(true);
        this._loading.set(false);
      },
      error: (error: ApiError) => {
        this._error.set(error.friendlyMessage);
        this._loading.set(false);
      },
    });
  }
}
