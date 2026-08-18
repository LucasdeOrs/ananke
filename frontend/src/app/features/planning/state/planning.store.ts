import { Injectable, computed, inject, signal } from '@angular/core';
import { ApiService } from '../../../core/api/api.service';
import { ApiError, PlanningPeriod, ProjectionResult, Recommendation, SafeToSpendResult } from '../../../core/models';

function currentPeriod(): PlanningPeriod {
  const now = new Date();
  return { month: now.getMonth() + 1, year: now.getFullYear() };
}

// Feature-scoped (NOT providedIn: 'root'), provided by PlanningPageComponent
// so it resets on navigation away. Combines two established patterns: the
// period-filter from BudgetStore (`load()` with no argument reloads the
// currently selected period; with an argument, switches it) and the
// per-resource isolation from DashboardStore (`projection`/`safeToSpend`
// are two independent GETs, each with its own loading/error, so a failure
// in one never affects the other).
//
// GET /planning/projection and GET /planning/safe-to-spend both derive their
// `recommendations` from the same underlying projection for a given period
// (see financial-planning.capability.ts), so for the same period they are
// guaranteed identical today — not just "sometimes overlapping" the way
// Dashboard's three independent sources can be. `recommendations` below
// still deduplicates defensively (same type+categoryId key as
// DashboardStore) rather than trusting that guarantee, since it's an
// implementation detail of the backend, not part of the documented
// contract.
@Injectable()
export class PlanningStore {
  private readonly api = inject(ApiService);

  private readonly _filter = signal<PlanningPeriod>(currentPeriod());

  private readonly _projection = signal<ProjectionResult | null>(null);
  private readonly _projectionLoading = signal(false);
  private readonly _projectionError = signal<string | null>(null);
  private readonly _projectionRecommendations = signal<Recommendation[]>([]);

  private readonly _safeToSpend = signal<SafeToSpendResult | null>(null);
  private readonly _safeToSpendLoading = signal(false);
  private readonly _safeToSpendError = signal<string | null>(null);
  private readonly _safeToSpendRecommendations = signal<Recommendation[]>([]);

  readonly filter = this._filter.asReadonly();

  readonly projection = this._projection.asReadonly();
  readonly projectionLoading = this._projectionLoading.asReadonly();
  readonly projectionError = this._projectionError.asReadonly();

  readonly safeToSpend = this._safeToSpend.asReadonly();
  readonly safeToSpendLoading = this._safeToSpendLoading.asReadonly();
  readonly safeToSpendError = this._safeToSpendError.asReadonly();

  readonly recommendations = computed(() => {
    const combined = [...this._projectionRecommendations(), ...this._safeToSpendRecommendations()];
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

  // With no argument, reloads whatever period is currently selected
  // (current period on the very first call). With an argument, switches
  // the selected period and loads that instead. Both resources are always
  // requested together — there's no case where the user wants only one.
  load(filter?: PlanningPeriod): void {
    const nextFilter = filter ?? this._filter();
    this._filter.set(nextFilter);
    this.loadProjection();
    this.loadSafeToSpend();
  }

  retryProjection(): void {
    this.loadProjection();
  }

  retrySafeToSpend(): void {
    this.loadSafeToSpend();
  }

  private loadProjection(): void {
    this._projectionLoading.set(true);
    this._projectionError.set(null);

    this.api.get<ProjectionResult>('/planning/projection', { params: { ...this._filter() } }).subscribe({
      next: (result) => {
        this._projection.set(result.data);
        this._projectionRecommendations.set(result.recommendations);
        this._projectionLoading.set(false);
      },
      error: (error: ApiError) => {
        this._projectionError.set(error.friendlyMessage);
        this._projectionLoading.set(false);
      },
    });
  }

  private loadSafeToSpend(): void {
    this._safeToSpendLoading.set(true);
    this._safeToSpendError.set(null);

    this.api.get<SafeToSpendResult>('/planning/safe-to-spend', { params: { ...this._filter() } }).subscribe({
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
}
