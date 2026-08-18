import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { errorInterceptor } from '../../../core/interceptors/error.interceptor';
import { GoalStore } from './goal.store';

describe('GoalStore', () => {
  let store: GoalStore;
  let httpMock: HttpTestingController;

  const okEnvelope = (data: unknown) => ({ success: true, data, recommendations: [], warnings: [] });
  const errorEnvelope = (code: string, field?: string) => ({
    success: false,
    errors: [{ code, message: 'boom', field }],
  });
  const goal = (id: string, overrides: Partial<Record<string, unknown>> = {}) => ({
    id,
    type: 'vacation',
    targetAmount: 200000,
    planningMonth: 8,
    planningYear: 2026,
    ...overrides,
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [GoalStore, provideHttpClient(withInterceptors([errorInterceptor])), provideHttpClientTesting()],
    });
    store = TestBed.inject(GoalStore);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('starts empty, not loading, filter defaulting to the current period', () => {
    const now = new Date();
    expect(store.goals()).toEqual([]);
    expect(store.loading()).toBe(false);
    expect(store.error()).toBeNull();
    expect(store.filter()).toEqual({ month: now.getMonth() + 1, year: now.getFullYear() });
    expect(store.saving()).toBe(false);
    expect(store.saveError()).toBeNull();
    expect(store.deletingId()).toBeNull();
    expect(store.deleteError()).toBeNull();
  });

  it('load() with no argument requests the currently selected (current) period', () => {
    const now = new Date();
    store.load();

    const req = httpMock.expectOne((r) => r.url.endsWith('/goals'));
    expect(req.request.params.get('month')).toBe(String(now.getMonth() + 1));
    expect(req.request.params.get('year')).toBe(String(now.getFullYear()));
    req.flush(okEnvelope({ goals: [] }));
  });

  it('load({month,year}) switches the selected period and requests it', () => {
    store.load({ month: 2, year: 2027 });

    const req = httpMock.expectOne((r) => r.url.endsWith('/goals'));
    expect(req.request.params.get('month')).toBe('2');
    expect(req.request.params.get('year')).toBe('2027');
    req.flush(okEnvelope({ goals: [] }));

    expect(store.filter()).toEqual({ month: 2, year: 2027 });
  });

  it('populates goals on success', () => {
    store.load({ month: 8, year: 2026 });
    httpMock.expectOne((r) => r.url.endsWith('/goals')).flush(okEnvelope({ goals: [goal('goal-1')] }));

    expect(store.goals().length).toBe(1);
    expect(store.loading()).toBe(false);
    expect(store.isEmpty()).toBe(false);
  });

  it('sets a friendly error message and stops loading on failure', () => {
    store.load({ month: 8, year: 2026 });
    httpMock
      .expectOne((r) => r.url.endsWith('/goals'))
      .flush(errorEnvelope('INTERNAL_ERROR'), { status: 500, statusText: 'Internal Server Error' });

    expect(store.loading()).toBe(false);
    expect(store.error()).toBeTruthy();
    expect(store.goals()).toEqual([]);
  });

  it('create() POSTs and refreshes the currently selected period on success', () => {
    store.load({ month: 8, year: 2026 });
    httpMock.expectOne((r) => r.url.endsWith('/goals')).flush(okEnvelope({ goals: [] }));

    const request = { type: 'vacation', targetAmount: 200000, planningMonth: 9, planningYear: 2026 };
    store.create(request);
    expect(store.saving()).toBe(true);

    const postReq = httpMock.expectOne((r) => r.method === 'POST' && r.url.endsWith('/goals'));
    expect(postReq.request.body).toEqual(request);
    postReq.flush(okEnvelope(goal('goal-1')));

    expect(store.saving()).toBe(false);
    expect(store.saveError()).toBeNull();

    // refresh() reloads the page's currently selected period (Aug 2026),
    // NOT the period the goal was just created for (Sep 2026) — same
    // approved convention as BudgetStore.
    const refreshReq = httpMock.expectOne((r) => r.method === 'GET' && r.url.endsWith('/goals'));
    expect(refreshReq.request.params.get('month')).toBe('8');
    refreshReq.flush(okEnvelope({ goals: [goal('goal-1')] }));
  });

  it('create() failure preserves the field-level ApiError and does not touch the already-loaded list', () => {
    store.load({ month: 8, year: 2026 });
    httpMock.expectOne((r) => r.url.endsWith('/goals')).flush(okEnvelope({ goals: [goal('goal-1')] }));

    store.create({ type: '', targetAmount: 200000 });
    const postReq = httpMock.expectOne((r) => r.method === 'POST' && r.url.endsWith('/goals'));
    postReq.flush(errorEnvelope('VALIDATION_ERROR', 'type'), { status: 400, statusText: 'Bad Request' });

    expect(store.saving()).toBe(false);
    expect(store.saveError()?.field).toBe('type');
    expect(store.goals().length).toBe(1); // untouched
    httpMock.expectNone((r) => r.method === 'GET' && r.url.endsWith('/goals'));
  });

  it('update() PUTs to /goals/{id} with only targetAmount and refreshes on success', () => {
    store.load({ month: 8, year: 2026 });
    httpMock.expectOne((r) => r.url.endsWith('/goals')).flush(okEnvelope({ goals: [goal('goal-1')] }));

    store.update('goal-1', { targetAmount: 350000 });
    expect(store.saving()).toBe(true);

    const putReq = httpMock.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/goals/goal-1'));
    expect(putReq.request.body).toEqual({ targetAmount: 350000 });
    putReq.flush(okEnvelope(goal('goal-1', { targetAmount: 350000 })));

    expect(store.saving()).toBe(false);
    httpMock
      .expectOne((r) => r.method === 'GET' && r.url.endsWith('/goals'))
      .flush(okEnvelope({ goals: [goal('goal-1', { targetAmount: 350000 })] }));
  });

  it('update() failure preserves the ApiError and leaves the list untouched', () => {
    store.load({ month: 8, year: 2026 });
    httpMock.expectOne((r) => r.url.endsWith('/goals')).flush(okEnvelope({ goals: [goal('goal-1')] }));

    store.update('missing', { targetAmount: 1000 });
    const putReq = httpMock.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/goals/missing'));
    putReq.flush(errorEnvelope('GOAL_NOT_FOUND', 'goalId'), { status: 404, statusText: 'Not Found' });

    expect(store.saving()).toBe(false);
    expect(store.saveError()?.field).toBe('goalId');
    expect(store.goals().length).toBe(1);
    httpMock.expectNone((r) => r.method === 'GET' && r.url.endsWith('/goals'));
  });

  it('delete() sets deletingId during the call and refreshes the list on success', () => {
    store.load({ month: 8, year: 2026 });
    httpMock.expectOne((r) => r.url.endsWith('/goals')).flush(okEnvelope({ goals: [goal('goal-1')] }));

    store.delete('goal-1');
    expect(store.deletingId()).toBe('goal-1');

    const deleteReq = httpMock.expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/goals/goal-1'));
    deleteReq.flush(okEnvelope(null));

    expect(store.deletingId()).toBeNull();
    expect(store.deleteError()).toBeNull();

    httpMock.expectOne((r) => r.method === 'GET' && r.url.endsWith('/goals')).flush(okEnvelope({ goals: [] }));
    expect(store.goals()).toEqual([]);
  });

  it('delete() failure clears deletingId, sets deleteError, and keeps the goal in the list', () => {
    store.load({ month: 8, year: 2026 });
    httpMock.expectOne((r) => r.url.endsWith('/goals')).flush(okEnvelope({ goals: [goal('goal-1')] }));

    store.delete('goal-1');
    const deleteReq = httpMock.expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/goals/goal-1'));
    deleteReq.flush(errorEnvelope('GOAL_NOT_FOUND'), { status: 404, statusText: 'Not Found' });

    expect(store.deletingId()).toBeNull();
    expect(store.deleteError()).toBeTruthy();
    expect(store.goals().map((g) => g.id)).toEqual(['goal-1']);
    httpMock.expectNone((r) => r.method === 'GET' && r.url.endsWith('/goals'));
  });
});
