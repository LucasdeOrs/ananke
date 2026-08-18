import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { errorInterceptor } from '../../../core/interceptors/error.interceptor';
import { BudgetStore } from './budget.store';

describe('BudgetStore', () => {
  let store: BudgetStore;
  let httpMock: HttpTestingController;

  const okEnvelope = (data: unknown) => ({ success: true, data, recommendations: [], warnings: [] });
  const errorEnvelope = (code: string, field?: string) => ({
    success: false,
    errors: [{ code, message: 'boom', field }],
  });
  const budget = (id: string, overrides: Partial<Record<string, unknown>> = {}) => ({
    id,
    categoryId: 'cat-1',
    planningMonth: 8,
    planningYear: 2026,
    limitAmount: 50000,
    consumedAmount: 32000,
    remainingAmount: 18000,
    utilization: 64,
    status: 'within_limit',
    ...overrides,
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [BudgetStore, provideHttpClient(withInterceptors([errorInterceptor])), provideHttpClientTesting()],
    });
    store = TestBed.inject(BudgetStore);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('starts empty, not loading, filter defaulting to the current period', () => {
    const now = new Date();
    expect(store.budgets()).toEqual([]);
    expect(store.totalBudget()).toBe(0);
    expect(store.remainingBudget()).toBe(0);
    expect(store.utilization()).toBe(0);
    expect(store.loading()).toBe(false);
    expect(store.error()).toBeNull();
    expect(store.filter()).toEqual({ month: now.getMonth() + 1, year: now.getFullYear() });
    expect(store.saving()).toBe(false);
    expect(store.saveError()).toBeNull();
  });

  it('load() with no argument requests the currently selected (current) period', () => {
    const now = new Date();
    store.load();

    const req = httpMock.expectOne((r) => r.url.endsWith('/budgets'));
    expect(req.request.params.get('month')).toBe(String(now.getMonth() + 1));
    expect(req.request.params.get('year')).toBe(String(now.getFullYear()));
    req.flush(okEnvelope({ budgets: [], totalBudget: 0, remainingBudget: 0, utilization: 0 }));
  });

  it('load({month,year}) switches the selected period and requests it', () => {
    store.load({ month: 2, year: 2027 });

    const req = httpMock.expectOne((r) => r.url.endsWith('/budgets'));
    expect(req.request.params.get('month')).toBe('2');
    expect(req.request.params.get('year')).toBe('2027');
    req.flush(okEnvelope({ budgets: [], totalBudget: 0, remainingBudget: 0, utilization: 0 }));

    expect(store.filter()).toEqual({ month: 2, year: 2027 });
  });

  it('populates budgets and aggregates on success', () => {
    store.load({ month: 8, year: 2026 });
    httpMock
      .expectOne((r) => r.url.endsWith('/budgets'))
      .flush(okEnvelope({ budgets: [budget('b1')], totalBudget: 50000, remainingBudget: 18000, utilization: 64 }));

    expect(store.budgets().length).toBe(1);
    expect(store.totalBudget()).toBe(50000);
    expect(store.remainingBudget()).toBe(18000);
    expect(store.utilization()).toBe(64);
    expect(store.loading()).toBe(false);
    expect(store.isEmpty()).toBe(false);
  });

  it('captures recommendations returned directly by GET /budgets', () => {
    store.load({ month: 8, year: 2026 });
    httpMock.expectOne((r) => r.url.endsWith('/budgets')).flush({
      success: true,
      data: { budgets: [budget('b1')], totalBudget: 50000, remainingBudget: 18000, utilization: 64 },
      recommendations: [
        { type: 'BUDGET_EXCEEDED', severity: 'critical', title: 'Over budget', description: 'Exceeded.', categoryId: 'cat-1' },
      ],
      warnings: [],
    });

    expect(store.recommendations().length).toBe(1);
    expect(store.recommendations()[0].type).toBe('BUDGET_EXCEEDED');
  });

  it('sets a friendly error message and stops loading on failure', () => {
    store.load({ month: 8, year: 2026 });
    httpMock
      .expectOne((r) => r.url.endsWith('/budgets'))
      .flush(errorEnvelope('INTERNAL_ERROR'), { status: 500, statusText: 'Internal Server Error' });

    expect(store.loading()).toBe(false);
    expect(store.error()).toBeTruthy();
    expect(store.budgets()).toEqual([]);
  });

  it('create() POSTs and refreshes the currently selected period on success', () => {
    store.load({ month: 8, year: 2026 });
    httpMock
      .expectOne((r) => r.url.endsWith('/budgets'))
      .flush(okEnvelope({ budgets: [], totalBudget: 0, remainingBudget: 0, utilization: 0 }));

    const request = { categoryId: 'cat-1', limitAmount: 50000, planningMonth: 9, planningYear: 2026 };
    store.create(request);
    expect(store.saving()).toBe(true);

    const postReq = httpMock.expectOne((r) => r.method === 'POST' && r.url.endsWith('/budgets'));
    expect(postReq.request.body).toEqual(request);
    postReq.flush(okEnvelope(budget('b1')));

    expect(store.saving()).toBe(false);
    expect(store.saveError()).toBeNull();

    // refresh() reloads the page's currently selected period (Aug 2026),
    // NOT the period the budget was just created for (Sep 2026) — approved
    // Phase 2.4 behavior.
    const refreshReq = httpMock.expectOne((r) => r.method === 'GET' && r.url.endsWith('/budgets'));
    expect(refreshReq.request.params.get('month')).toBe('8');
    expect(refreshReq.request.params.get('year')).toBe('2026');
    refreshReq.flush(okEnvelope({ budgets: [budget('b1')], totalBudget: 50000, remainingBudget: 18000, utilization: 64 }));
  });

  it('create() failure preserves the field-level ApiError and does not touch the already-loaded list', () => {
    store.load({ month: 8, year: 2026 });
    httpMock
      .expectOne((r) => r.url.endsWith('/budgets'))
      .flush(okEnvelope({ budgets: [budget('b1')], totalBudget: 50000, remainingBudget: 18000, utilization: 64 }));

    store.create({ categoryId: 'cat-1', limitAmount: 10000 });
    const postReq = httpMock.expectOne((r) => r.method === 'POST' && r.url.endsWith('/budgets'));
    postReq.flush(errorEnvelope('BUDGET_ALREADY_EXISTS', 'categoryId'), { status: 409, statusText: 'Conflict' });

    expect(store.saving()).toBe(false);
    expect(store.saveError()?.field).toBe('categoryId');
    expect(store.budgets().length).toBe(1); // untouched
    httpMock.expectNone((r) => r.method === 'GET' && r.url.endsWith('/budgets'));
  });

  it('update() PUTs to /budgets/{id} and refreshes on success', () => {
    store.load({ month: 8, year: 2026 });
    httpMock
      .expectOne((r) => r.url.endsWith('/budgets'))
      .flush(okEnvelope({ budgets: [budget('b1')], totalBudget: 50000, remainingBudget: 18000, utilization: 64 }));

    store.update('b1', { limitAmount: 60000 });
    expect(store.saving()).toBe(true);

    const putReq = httpMock.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/budgets/b1'));
    expect(putReq.request.body).toEqual({ limitAmount: 60000 });
    putReq.flush(okEnvelope(budget('b1', { limitAmount: 60000 })));

    expect(store.saving()).toBe(false);
    httpMock
      .expectOne((r) => r.method === 'GET' && r.url.endsWith('/budgets'))
      .flush(okEnvelope({ budgets: [budget('b1', { limitAmount: 60000 })], totalBudget: 60000, remainingBudget: 28000, utilization: 53.33 }));
  });

  it('update() failure preserves the ApiError and leaves the list untouched', () => {
    store.load({ month: 8, year: 2026 });
    httpMock
      .expectOne((r) => r.url.endsWith('/budgets'))
      .flush(okEnvelope({ budgets: [budget('b1')], totalBudget: 50000, remainingBudget: 18000, utilization: 64 }));

    store.update('missing', { limitAmount: 1000 });
    const putReq = httpMock.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/budgets/missing'));
    putReq.flush(errorEnvelope('BUDGET_NOT_FOUND', 'budgetId'), { status: 404, statusText: 'Not Found' });

    expect(store.saving()).toBe(false);
    expect(store.saveError()?.field).toBe('budgetId');
    expect(store.budgets().length).toBe(1);
    httpMock.expectNone((r) => r.method === 'GET' && r.url.endsWith('/budgets'));
  });
});
