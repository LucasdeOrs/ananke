import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { errorInterceptor } from '../../../core/interceptors/error.interceptor';
import { Recommendation } from '../../../core/models';
import { InsightsStore } from './insights.store';

describe('InsightsStore', () => {
  let store: InsightsStore;
  let httpMock: HttpTestingController;

  const okEnvelope = (data: unknown, recommendations: unknown[] = []) => ({
    success: true,
    data,
    recommendations,
    warnings: [],
  });
  const errorEnvelope = { success: false, errors: [{ code: 'INTERNAL_ERROR', message: 'boom' }] };
  const errorOptions = { status: 500, statusText: 'Internal Server Error' };

  const summary = (overrides: Partial<Record<string, unknown>> = {}) => ({
    period: { month: 8, year: 2026 },
    totalSpent: 50000,
    topCategories: [],
    spendingTrend: { currentTotal: 50000, previousTotal: 40000, changeAmount: 10000, changePercent: 25, byCategory: [] },
    budgetHealth: { totalBudgets: 1, withinLimitCount: 1, approachingLimitCount: 0, exceededCount: 0, totalBudgeted: 100000, totalConsumed: 50000 },
    ...overrides,
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [InsightsStore, provideHttpClient(withInterceptors([errorInterceptor])), provideHttpClientTesting()],
    });
    store = TestBed.inject(InsightsStore);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('starts empty, not loading, filter defaulting to the current period', () => {
    const now = new Date();
    expect(store.summary()).toBeNull();
    expect(store.loading()).toBe(false);
    expect(store.error()).toBeNull();
    expect(store.recommendations()).toEqual([]);
    expect(store.filter()).toEqual({ month: now.getMonth() + 1, year: now.getFullYear() });
  });

  it('load() with no argument requests the currently selected (current) period', () => {
    const now = new Date();
    store.load();

    const req = httpMock.expectOne((r) => r.url.endsWith('/insights/monthly'));
    expect(req.request.params.get('month')).toBe(String(now.getMonth() + 1));
    expect(req.request.params.get('year')).toBe(String(now.getFullYear()));
    req.flush(okEnvelope(summary()));
  });

  it('load({month,year}) switches the selected period and requests it', () => {
    store.load({ month: 2, year: 2027 });

    const req = httpMock.expectOne((r) => r.url.endsWith('/insights/monthly'));
    expect(req.request.params.get('month')).toBe('2');
    expect(req.request.params.get('year')).toBe('2027');
    req.flush(okEnvelope(summary({ period: { month: 2, year: 2027 } })));

    expect(store.filter()).toEqual({ month: 2, year: 2027 });
  });

  it('populates summary and recommendations on success', () => {
    const rec: Recommendation = { type: 'SAFE_TO_SPEND', severity: 'info', title: 'On track', description: 'No issues.' };
    store.load();
    httpMock.expectOne((r) => r.url.endsWith('/insights/monthly')).flush(okEnvelope(summary(), [rec]));

    expect(store.loading()).toBe(false);
    expect(store.summary()?.totalSpent).toBe(50000);
    expect(store.recommendations()).toEqual([rec]);
  });

  it('sets a friendly error message and stops loading on failure', () => {
    store.load();
    httpMock.expectOne((r) => r.url.endsWith('/insights/monthly')).flush(errorEnvelope, errorOptions);

    expect(store.loading()).toBe(false);
    expect(store.error()).toBeTruthy();
    expect(store.summary()).toBeNull();
  });

  it('retry() refetches the currently selected period', () => {
    store.load({ month: 8, year: 2026 });
    httpMock.expectOne((r) => r.url.endsWith('/insights/monthly')).flush(errorEnvelope, errorOptions);

    store.retry();

    const req = httpMock.expectOne((r) => r.url.endsWith('/insights/monthly'));
    expect(req.request.params.get('month')).toBe('8');
    req.flush(okEnvelope(summary()));

    expect(store.error()).toBeNull();
    expect(store.summary()).not.toBeNull();
  });

  it('a new period replaces the previous data', () => {
    store.load({ month: 8, year: 2026 });
    httpMock.expectOne((r) => r.url.endsWith('/insights/monthly')).flush(okEnvelope(summary({ totalSpent: 50000 })));

    store.load({ month: 9, year: 2026 });
    httpMock
      .expectOne((r) => r.url.endsWith('/insights/monthly'))
      .flush(okEnvelope(summary({ period: { month: 9, year: 2026 }, totalSpent: 90000 })));

    expect(store.summary()?.totalSpent).toBe(90000);
    expect(store.filter()).toEqual({ month: 9, year: 2026 });
  });
});
