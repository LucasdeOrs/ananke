import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { errorInterceptor } from '../../../core/interceptors/error.interceptor';
import { SimulationStore } from './simulation.store';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('SimulationStore', () => {
  let store: SimulationStore;
  let httpMock: HttpTestingController;

  const okEnvelope = (data: unknown) => ({ success: true, data, recommendations: [], warnings: [] });
  const request = { amount: 25000, description: 'New headphones', categoryId: 'cat-1' };
  const result = {
    amount: 25000,
    description: 'New headphones',
    categoryId: 'cat-1',
    affordable: true,
    before: { totalSpent: 20000, remainingBalance: 480000, projectedInvestment: 480000, safeSpendingLimit: 380000 },
    after: { totalSpent: 45000, remainingBalance: 455000, projectedInvestment: 455000, safeSpendingLimit: 355000 },
    projectedBudget: null,
    projectedInvestment: 455000,
    projectedGoals: {
      investmentTarget: 100000,
      projectedInvestmentBefore: 480000,
      projectedInvestmentAfter: 455000,
      goalShortfall: 0,
      goalPreserved: true,
    },
    financialImpact: { balanceChange: -25000, investmentChange: -25000, budgetUtilizationChange: null },
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        SimulationStore,
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    store = TestBed.inject(SimulationStore);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('starts with no result, not loading, no error', () => {
    expect(store.result()).toBeNull();
    expect(store.loading()).toBe(false);
    expect(store.error()).toBeNull();
  });

  it('simulate() clears any previous result immediately and sets loading', () => {
    store.simulate(request);

    expect(store.result()).toBeNull();
    expect(store.loading()).toBe(true);

    httpMock.expectOne((r) => r.url.endsWith('/simulations')).flush(okEnvelope(result));
  });

  it('POSTs the request body exactly as given (conversion happens in the form, not here)', () => {
    store.simulate(request);

    const req = httpMock.expectOne((r) => r.method === 'POST' && r.url.endsWith('/simulations'));
    expect(req.request.body).toEqual(request);
    req.flush(okEnvelope(result));
  });

  it('populates result and clears loading on success', () => {
    store.simulate(request);
    httpMock.expectOne((r) => r.url.endsWith('/simulations')).flush(okEnvelope(result));

    expect(store.loading()).toBe(false);
    expect(store.error()).toBeNull();
    expect(store.result()).toEqual(result);
  });

  it('captures recommendations from the simulation result and clears them on the next simulate()', () => {
    store.simulate(request);
    httpMock.expectOne((r) => r.url.endsWith('/simulations')).flush({
      success: true,
      data: result,
      recommendations: [{ type: 'SAFE_TO_SPEND', severity: 'info', title: 'On track', description: 'No issues.' }],
      warnings: [],
    });
    expect(store.recommendations().length).toBe(1);

    store.simulate({ amount: 5000 });
    expect(store.recommendations()).toEqual([]);

    httpMock.expectOne((r) => r.url.endsWith('/simulations')).flush(okEnvelope({ ...result, amount: 5000 }));
  });

  it('simulate() sends a well-formed v4 UUID as the Idempotency-Key header', () => {
    store.simulate(request);

    const req = httpMock.expectOne((r) => r.method === 'POST' && r.url.endsWith('/simulations'));
    // Computed once as part of building the request, before subscribe()
    // runs — fixed for the lifetime of this call, so any retry of this exact
    // HTTP request would carry the same value.
    expect(req.request.headers.get('Idempotency-Key')).toMatch(UUID_V4);
    req.flush(okEnvelope(result));
  });

  it('two independent simulate() calls each receive their own Idempotency-Key', () => {
    store.simulate(request);
    const firstReq = httpMock.expectOne((r) => r.method === 'POST' && r.url.endsWith('/simulations'));
    const firstKey = firstReq.request.headers.get('Idempotency-Key');
    firstReq.flush(
      { success: false, errors: [{ code: 'CATEGORY_NOT_FOUND', message: 'boom', field: 'categoryId' }] },
      { status: 404, statusText: 'Not Found' },
    );

    // A new, independent simulation — no cross-call retry mechanism exists
    // in this store, so a previous, already-concluded attempt's key must
    // never be reused.
    store.simulate(request);
    const secondReq = httpMock.expectOne((r) => r.method === 'POST' && r.url.endsWith('/simulations'));
    const secondKey = secondReq.request.headers.get('Idempotency-Key');
    expect(secondKey).toMatch(UUID_V4);
    expect(secondKey).not.toBe(firstKey);
    secondReq.flush(okEnvelope(result));
  });

  it('on failure: sets the full ApiError (with field), clears loading, never restores a result', () => {
    store.simulate(request);
    httpMock
      .expectOne((r) => r.url.endsWith('/simulations'))
      .flush(
        { success: false, errors: [{ code: 'CATEGORY_NOT_FOUND', message: 'boom', field: 'categoryId' }] },
        { status: 404, statusText: 'Not Found' },
      );

    expect(store.loading()).toBe(false);
    expect(store.error()?.code).toBe('CATEGORY_NOT_FOUND');
    expect(store.error()?.field).toBe('categoryId');
    expect(store.result()).toBeNull();
  });

  it('a second, successful simulate() replaces the previous result (no accumulation — this is not a list)', () => {
    store.simulate(request);
    httpMock.expectOne((r) => r.url.endsWith('/simulations')).flush(okEnvelope(result));
    expect(store.result()).toEqual(result);

    store.simulate({ amount: 5000 });
    const req = httpMock.expectOne((r) => r.url.endsWith('/simulations'));
    const secondResult = { ...result, amount: 5000, categoryId: undefined };
    req.flush(okEnvelope(secondResult));

    expect(store.result()).toEqual(secondResult);
  });

  it('reset() clears result and error with no HTTP call', () => {
    store.simulate(request);
    httpMock
      .expectOne((r) => r.url.endsWith('/simulations'))
      .flush(
        { success: false, errors: [{ code: 'INTERNAL_ERROR', message: 'boom' }] },
        { status: 500, statusText: 'Internal Server Error' },
      );
    expect(store.error()).toBeTruthy();

    store.reset();

    expect(store.result()).toBeNull();
    expect(store.error()).toBeNull();
    // No further request — httpMock.verify() in afterEach confirms nothing outstanding.
  });
});
