import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from '../../../core/api/api.service';
import { ApiError, CreateSimulationRequest, Recommendation, SimulationResult } from '../../../core/models';

// Feature-scoped (NOT providedIn: 'root'). The simplest store yet — no
// list, no GET, no persistence: POST /simulations is the only call this
// feature ever makes. `error` keeps the full ApiError (not just a friendly
// string) because CATEGORY_NOT_FOUND arrives with `field: 'categoryId'`
// and SimulationFormComponent needs that to map it onto the right control.
//
// `simulate()` clears the previous `result` immediately (approved Phase
// 2.7 decision) — a stale result must never sit next to a fresh
// calculation in flight, and a failed attempt never restores it.
@Injectable()
export class SimulationStore {
  private readonly api = inject(ApiService);

  private readonly _result = signal<SimulationResult | null>(null);
  private readonly _loading = signal(false);
  private readonly _error = signal<ApiError | null>(null);
  private readonly _recommendations = signal<Recommendation[]>([]);

  readonly result = this._result.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly recommendations = this._recommendations.asReadonly();

  // One fresh Idempotency-Key per call, same reasoning as ExpenseStore.create()
  // — scoped to this single POST so a retried delivery of the same request
  // returns the backend's cached result instead of recomputing it, while a
  // later independent simulate() call always gets a new key.
  simulate(request: CreateSimulationRequest): void {
    this._result.set(null);
    this._error.set(null);
    this._recommendations.set([]);
    this._loading.set(true);

    this.api.post<SimulationResult>('/simulations', request, { headers: { 'Idempotency-Key': crypto.randomUUID() } }).subscribe({
      next: (result) => {
        this._result.set(result.data);
        this._recommendations.set(result.recommendations);
        this._loading.set(false);
      },
      error: (error: ApiError) => {
        this._error.set(error);
        this._loading.set(false);
      },
    });
  }

  // "Nova simulação" — local state only, no HTTP call.
  reset(): void {
    this._result.set(null);
    this._error.set(null);
    this._recommendations.set([]);
  }
}
