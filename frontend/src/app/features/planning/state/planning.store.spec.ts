import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { errorInterceptor } from '../../../core/interceptors/error.interceptor';
import { Recommendation } from '../../../core/models';
import { PlanningStore } from './planning.store';

describe('PlanningStore', () => {
  let store: PlanningStore;
  let httpMock: HttpTestingController;

  const okEnvelope = (data: unknown, recommendations: unknown[] = []) => ({
    success: true,
    data,
    recommendations,
    warnings: [],
  });
  const errorEnvelope = { success: false, errors: [{ code: 'INTERNAL_ERROR', message: 'boom' }] };
  const errorOptions = { status: 500, statusText: 'Internal Server Error' };

  const projection = (overrides: Partial<Record<string, unknown>> = {}) => ({
    period: { month: 8, year: 2026 },
    monthlyIncome: 500000,
    investmentTarget: 50000,
    totalSpent: 100000,
    remainingBalance: 400000,
    projectedInvestment: 400000,
    categories: [],
    ...overrides,
  });
  const safeToSpend = (overrides: Partial<Record<string, unknown>> = {}) => ({
    period: { month: 8, year: 2026 },
    safeSpendingLimit: 350000,
    projectedInvestment: 400000,
    projectedBalance: 400000,
    confidence: 'high',
    ...overrides,
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [PlanningStore, provideHttpClient(withInterceptors([errorInterceptor])), provideHttpClientTesting()],
    });
    store = TestBed.inject(PlanningStore);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('starts with both resources empty, not loading, filter defaulting to the current period', () => {
    const now = new Date();
    expect(store.projection()).toBeNull();
    expect(store.projectionLoading()).toBe(false);
    expect(store.projectionError()).toBeNull();
    expect(store.safeToSpend()).toBeNull();
    expect(store.safeToSpendLoading()).toBe(false);
    expect(store.safeToSpendError()).toBeNull();
    expect(store.filter()).toEqual({ month: now.getMonth() + 1, year: now.getFullYear() });
    expect(store.recommendations()).toEqual([]);
  });

  it('load() with no argument requests the currently selected (current) period for both resources', () => {
    const now = new Date();
    store.load();

    const projectionReq = httpMock.expectOne((r) => r.url.endsWith('/planning/projection'));
    expect(projectionReq.request.params.get('month')).toBe(String(now.getMonth() + 1));
    expect(projectionReq.request.params.get('year')).toBe(String(now.getFullYear()));
    projectionReq.flush(okEnvelope(projection()));

    const safeToSpendReq = httpMock.expectOne((r) => r.url.endsWith('/planning/safe-to-spend'));
    expect(safeToSpendReq.request.params.get('month')).toBe(String(now.getMonth() + 1));
    expect(safeToSpendReq.request.params.get('year')).toBe(String(now.getFullYear()));
    safeToSpendReq.flush(okEnvelope(safeToSpend()));
  });

  it('load({month,year}) switches the selected period and requests both endpoints with it', () => {
    store.load({ month: 2, year: 2027 });

    const projectionReq = httpMock.expectOne((r) => r.url.endsWith('/planning/projection'));
    expect(projectionReq.request.params.get('month')).toBe('2');
    expect(projectionReq.request.params.get('year')).toBe('2027');
    projectionReq.flush(okEnvelope(projection({ period: { month: 2, year: 2027 } })));

    const safeToSpendReq = httpMock.expectOne((r) => r.url.endsWith('/planning/safe-to-spend'));
    expect(safeToSpendReq.request.params.get('month')).toBe('2');
    expect(safeToSpendReq.request.params.get('year')).toBe('2027');
    safeToSpendReq.flush(okEnvelope(safeToSpend({ period: { month: 2, year: 2027 } })));

    expect(store.filter()).toEqual({ month: 2, year: 2027 });
  });

  it('populates projection on success', () => {
    store.load();
    httpMock.expectOne((r) => r.url.endsWith('/planning/projection')).flush(okEnvelope(projection()));
    httpMock.expectOne((r) => r.url.endsWith('/planning/safe-to-spend')).flush(okEnvelope(safeToSpend()));

    expect(store.projectionLoading()).toBe(false);
    expect(store.projection()?.monthlyIncome).toBe(500000);
  });

  it('populates safeToSpend on success', () => {
    store.load();
    httpMock.expectOne((r) => r.url.endsWith('/planning/projection')).flush(okEnvelope(projection()));
    httpMock.expectOne((r) => r.url.endsWith('/planning/safe-to-spend')).flush(okEnvelope(safeToSpend()));

    expect(store.safeToSpendLoading()).toBe(false);
    expect(store.safeToSpend()?.safeSpendingLimit).toBe(350000);
  });

  it('a failure in projection does not affect safeToSpend', () => {
    store.load();
    httpMock.expectOne((r) => r.url.endsWith('/planning/projection')).flush(errorEnvelope, errorOptions);
    httpMock.expectOne((r) => r.url.endsWith('/planning/safe-to-spend')).flush(okEnvelope(safeToSpend()));

    expect(store.projectionLoading()).toBe(false);
    expect(store.projectionError()).toBeTruthy();
    expect(store.projection()).toBeNull();

    expect(store.safeToSpendError()).toBeNull();
    expect(store.safeToSpend()).not.toBeNull();
  });

  it('a failure in safeToSpend does not affect projection', () => {
    store.load();
    httpMock.expectOne((r) => r.url.endsWith('/planning/projection')).flush(okEnvelope(projection()));
    httpMock.expectOne((r) => r.url.endsWith('/planning/safe-to-spend')).flush(errorEnvelope, errorOptions);

    expect(store.safeToSpendLoading()).toBe(false);
    expect(store.safeToSpendError()).toBeTruthy();
    expect(store.safeToSpend()).toBeNull();

    expect(store.projectionError()).toBeNull();
    expect(store.projection()).not.toBeNull();
  });

  it('retryProjection() refetches only projection', () => {
    store.load();
    httpMock.expectOne((r) => r.url.endsWith('/planning/projection')).flush(errorEnvelope, errorOptions);
    httpMock.expectOne((r) => r.url.endsWith('/planning/safe-to-spend')).flush(okEnvelope(safeToSpend()));

    store.retryProjection();
    expect(store.projectionLoading()).toBe(true);

    httpMock.expectOne((r) => r.url.endsWith('/planning/projection')).flush(okEnvelope(projection()));
    httpMock.expectNone((r) => r.url.endsWith('/planning/safe-to-spend'));

    expect(store.projectionError()).toBeNull();
    expect(store.projection()).not.toBeNull();
  });

  it('retrySafeToSpend() refetches only safeToSpend', () => {
    store.load();
    httpMock.expectOne((r) => r.url.endsWith('/planning/projection')).flush(okEnvelope(projection()));
    httpMock.expectOne((r) => r.url.endsWith('/planning/safe-to-spend')).flush(errorEnvelope, errorOptions);

    store.retrySafeToSpend();
    expect(store.safeToSpendLoading()).toBe(true);

    httpMock.expectOne((r) => r.url.endsWith('/planning/safe-to-spend')).flush(okEnvelope(safeToSpend()));
    httpMock.expectNone((r) => r.url.endsWith('/planning/projection'));

    expect(store.safeToSpendError()).toBeNull();
    expect(store.safeToSpend()).not.toBeNull();
  });

  it('captures recommendations from both endpoints', () => {
    const goalAtRisk: Recommendation = { type: 'GOAL_AT_RISK', severity: 'warning', title: 'Goal at risk', description: 'Below target.' };
    const budgetWarning: Recommendation = { type: 'BUDGET_WARNING', severity: 'warning', title: 'Nearing limit', description: 'At 85%.', categoryId: 'cat-1' };

    store.load();
    httpMock.expectOne((r) => r.url.endsWith('/planning/projection')).flush(okEnvelope(projection(), [goalAtRisk]));
    httpMock.expectOne((r) => r.url.endsWith('/planning/safe-to-spend')).flush(okEnvelope(safeToSpend(), [budgetWarning]));

    expect(store.recommendations()).toEqual([goalAtRisk, budgetWarning]);
  });

  it('deduplicates recommendations that are identical across both endpoints, by type+categoryId', () => {
    const safeToSpendRec: Recommendation = { type: 'SAFE_TO_SPEND', severity: 'info', title: 'On track', description: 'No issues.' };

    store.load();
    // Both endpoints derive recommendations from the same projection for the
    // same period, so returning the identical recommendation from both is
    // the real-world case being guarded against here, not a hypothetical.
    httpMock.expectOne((r) => r.url.endsWith('/planning/projection')).flush(okEnvelope(projection(), [safeToSpendRec]));
    httpMock
      .expectOne((r) => r.url.endsWith('/planning/safe-to-spend'))
      .flush(okEnvelope(safeToSpend(), [safeToSpendRec]));

    expect(store.recommendations()).toEqual([safeToSpendRec]);
  });

  it('a new period replaces the previous data for both resources', () => {
    store.load({ month: 8, year: 2026 });
    httpMock
      .expectOne((r) => r.url.endsWith('/planning/projection'))
      .flush(okEnvelope(projection({ monthlyIncome: 500000 })));
    httpMock
      .expectOne((r) => r.url.endsWith('/planning/safe-to-spend'))
      .flush(okEnvelope(safeToSpend({ safeSpendingLimit: 350000 })));

    store.load({ month: 9, year: 2026 });
    httpMock
      .expectOne((r) => r.url.endsWith('/planning/projection'))
      .flush(okEnvelope(projection({ period: { month: 9, year: 2026 }, monthlyIncome: 600000 })));
    httpMock
      .expectOne((r) => r.url.endsWith('/planning/safe-to-spend'))
      .flush(okEnvelope(safeToSpend({ period: { month: 9, year: 2026 }, safeSpendingLimit: 450000 })));

    expect(store.projection()?.monthlyIncome).toBe(600000);
    expect(store.safeToSpend()?.safeSpendingLimit).toBe(450000);
    expect(store.filter()).toEqual({ month: 9, year: 2026 });
  });
});
