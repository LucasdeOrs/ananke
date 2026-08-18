import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from '../../../core/api/api.service';
import { ApiError, MonthlyInsightsResult, PlanningPeriod, Recommendation } from '../../../core/models';

function currentPeriod(): PlanningPeriod {
  const now = new Date();
  return { month: now.getMonth() + 1, year: now.getFullYear() };
}

// Feature-scoped (NOT providedIn: 'root'), provided by InsightsPageComponent.
// Same period-filter shape as BudgetStore/PlanningStore (`load()` with no
// argument reloads the currently selected period; with an argument, switches
// it). Only GET /insights/monthly — the weekly/categories endpoints exist on
// the backend and for the AI, but this phase's UI scope is the monthly
// summary only (approved Phase 3.6 decision, same "no calendars/charts"
// simplicity principle as Recurring Expenses).
@Injectable()
export class InsightsStore {
  private readonly api = inject(ApiService);

  private readonly _filter = signal<PlanningPeriod>(currentPeriod());
  private readonly _summary = signal<MonthlyInsightsResult | null>(null);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);
  private readonly _recommendations = signal<Recommendation[]>([]);

  readonly filter = this._filter.asReadonly();
  readonly summary = this._summary.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly recommendations = this._recommendations.asReadonly();

  load(filter?: PlanningPeriod): void {
    const nextFilter = filter ?? this._filter();
    this._filter.set(nextFilter);
    this._loading.set(true);
    this._error.set(null);

    this.api.get<MonthlyInsightsResult>('/insights/monthly', { params: { ...nextFilter } }).subscribe({
      next: (result) => {
        this._summary.set(result.data);
        this._recommendations.set(result.recommendations);
        this._loading.set(false);
      },
      error: (error: ApiError) => {
        this._error.set(error.friendlyMessage);
        this._loading.set(false);
      },
    });
  }

  retry(): void {
    this.load(this._filter());
  }
}
