import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from '../../../core/api/api.service';
import { ApiError, FinancialProfile, UpdateFinancialProfileRequest } from '../../../core/models';

// Feature-scoped (NOT providedIn: 'root'), same pattern as
// ExpenseStore/BudgetStore. Simpler than both: a single record, not a
// list — no `filter`, no pagination, no delete (the API has none).
//
// `update()` sets `profile` directly from the PUT response instead of
// calling a separate `refresh()`/GET — PUT /profile always returns the
// complete, current ProfileView (confirmed by e2e: a partial patch still
// echoes back all 4 fields), so a second round-trip would be redundant.
@Injectable()
export class ProfileStore {
  private readonly api = inject(ApiService);

  private readonly _profile = signal<FinancialProfile | null>(null);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);

  private readonly _saving = signal(false);
  private readonly _saveError = signal<ApiError | null>(null);

  readonly profile = this._profile.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  readonly saving = this._saving.asReadonly();
  readonly saveError = this._saveError.asReadonly();

  load(): void {
    this._loading.set(true);
    this._error.set(null);

    this.api.get<FinancialProfile>('/profile').subscribe({
      next: (result) => {
        this._profile.set(result.data);
        this._loading.set(false);
      },
      error: (error: ApiError) => {
        this._error.set(error.friendlyMessage);
        this._loading.set(false);
      },
    });
  }

  update(request: UpdateFinancialProfileRequest): void {
    this._saving.set(true);
    this._saveError.set(null);

    this.api.put<FinancialProfile>('/profile', request).subscribe({
      next: (result) => {
        this._profile.set(result.data);
        this._saving.set(false);
      },
      error: (error: ApiError) => {
        this._saveError.set(error);
        this._saving.set(false);
      },
    });
  }
}
