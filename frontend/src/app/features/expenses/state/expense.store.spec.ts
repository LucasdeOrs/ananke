import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { errorInterceptor } from '../../../core/interceptors/error.interceptor';
import { ExpenseStore } from './expense.store';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('ExpenseStore', () => {
  let store: ExpenseStore;
  let httpMock: HttpTestingController;

  const okEnvelope = (data: unknown) => ({ success: true, data, recommendations: [], warnings: [] });
  const errorEnvelope = (code: string, field?: string) => ({
    success: false,
    errors: [{ code, message: 'boom', field }],
  });
  const expense = (id: string, description = 'Coffee') => ({
    id,
    description,
    amount: 1500,
    categoryId: 'cat-1',
    occurredAt: '2026-08-01T00:00:00Z',
    createdAt: '2026-08-01T00:00:00Z',
    updatedAt: '2026-08-01T00:00:00Z',
  });
  const createRequest = {
    description: 'Coffee',
    amount: 1500,
    categoryId: 'cat-1',
    occurredAt: '2026-08-01T00:00:00Z',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        ExpenseStore,
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    store = TestBed.inject(ExpenseStore);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('starts empty, not loading, no mutation in flight', () => {
    expect(store.expenses()).toEqual([]);
    expect(store.total()).toBe(0);
    expect(store.loading()).toBe(false);
    expect(store.error()).toBeNull();
    expect(store.isEmpty()).toBe(true);
    expect(store.hasMore()).toBe(false);
    expect(store.saving()).toBe(false);
    expect(store.saveError()).toBeNull();
    expect(store.deletingId()).toBeNull();
    expect(store.deleteError()).toBeNull();
  });

  it('sets loading while the request is in flight, then populates expenses/total on success', () => {
    store.load();
    expect(store.loading()).toBe(true);

    httpMock.expectOne((r) => r.url.endsWith('/expenses')).flush(okEnvelope({ items: [expense('exp-1')], total: 1 }));

    expect(store.loading()).toBe(false);
    expect(store.expenses().length).toBe(1);
    expect(store.total()).toBe(1);
    expect(store.isEmpty()).toBe(false);
    expect(store.error()).toBeNull();
  });

  it('sets a friendly error message and stops loading when the request fails', () => {
    store.load();

    httpMock.expectOne((r) => r.url.endsWith('/expenses')).flush(errorEnvelope('INTERNAL_ERROR'), {
      status: 500,
      statusText: 'Internal Server Error',
    });

    expect(store.loading()).toBe(false);
    expect(store.error()).toBeTruthy();
    expect(store.expenses()).toEqual([]);
  });

  it('load() sends only the filter fields passed, forcing limit=20 and offset=0', () => {
    store.load({ month: 8, year: 2026, categoryId: 'cat-1' });

    const req = httpMock.expectOne((r) => r.url.endsWith('/expenses'));
    expect(req.request.params.get('month')).toBe('8');
    expect(req.request.params.get('year')).toBe('2026');
    expect(req.request.params.get('categoryId')).toBe('cat-1');
    expect(req.request.params.get('limit')).toBe('20');
    expect(req.request.params.get('offset')).toBe('0');
    req.flush(okEnvelope({ items: [], total: 0 }));
  });

  it('load() with no filter sends no month/year/categoryId (all-time)', () => {
    store.load();

    const req = httpMock.expectOne((r) => r.url.endsWith('/expenses'));
    expect(req.request.params.has('month')).toBe(false);
    expect(req.request.params.has('year')).toBe(false);
    expect(req.request.params.has('categoryId')).toBe(false);
    req.flush(okEnvelope({ items: [], total: 0 }));
  });

  it('loadMore() appends items and advances offset, without replacing existing ones', () => {
    store.load();
    httpMock.expectOne((r) => r.url.endsWith('/expenses')).flush(okEnvelope({ items: [expense('exp-1')], total: 2 }));
    expect(store.hasMore()).toBe(true);

    store.loadMore();
    const req = httpMock.expectOne((r) => r.url.endsWith('/expenses'));
    expect(req.request.params.get('offset')).toBe('1');
    req.flush(okEnvelope({ items: [expense('exp-2')], total: 2 }));

    expect(store.expenses().map((e) => e.id)).toEqual(['exp-1', 'exp-2']);
    expect(store.hasMore()).toBe(false);
  });

  it('loadMore() is a no-op once hasMore() is false', () => {
    store.load();
    httpMock.expectOne((r) => r.url.endsWith('/expenses')).flush(okEnvelope({ items: [expense('exp-1')], total: 1 }));
    expect(store.hasMore()).toBe(false);

    store.loadMore();
    httpMock.expectNone((r) => r.url.endsWith('/expenses'));
  });

  it('create() sets saving, POSTs the request, and refreshes the list on success', () => {
    store.create(createRequest);
    expect(store.saving()).toBe(true);

    const postReq = httpMock.expectOne((r) => r.method === 'POST' && r.url.endsWith('/expenses'));
    expect(postReq.request.body).toEqual(createRequest);
    postReq.flush(okEnvelope({ expense: expense('exp-1'), updatedBudget: null, updatedProjection: {} }));

    expect(store.saving()).toBe(false);
    expect(store.saveError()).toBeNull();

    const refreshReq = httpMock.expectOne((r) => r.method === 'GET' && r.url.endsWith('/expenses'));
    refreshReq.flush(okEnvelope({ items: [expense('exp-1')], total: 1 }));
    expect(store.expenses().length).toBe(1);
  });

  it('create() failure preserves the field-level ApiError and does not touch the already-loaded list', () => {
    store.load();
    httpMock.expectOne((r) => r.url.endsWith('/expenses')).flush(okEnvelope({ items: [expense('exp-1')], total: 1 }));

    store.create(createRequest);
    const postReq = httpMock.expectOne((r) => r.method === 'POST' && r.url.endsWith('/expenses'));
    postReq.flush(errorEnvelope('VALIDATION_ERROR', 'description'), { status: 400, statusText: 'Bad Request' });

    expect(store.saving()).toBe(false);
    expect(store.saveError()?.field).toBe('description');
    expect(store.expenses().length).toBe(1); // untouched
    httpMock.expectNone((r) => r.method === 'GET' && r.url.endsWith('/expenses'));
  });

  it('create() sends a well-formed v4 UUID as the Idempotency-Key header', () => {
    store.create(createRequest);

    const postReq = httpMock.expectOne((r) => r.method === 'POST' && r.url.endsWith('/expenses'));
    // The key is computed once, as part of building the request, before
    // subscribe() runs — so it's fixed for the lifetime of this call: any
    // retry of this exact HTTP request (network-level, not exercised by this
    // codebase today, which has no retry() operator) would carry the same
    // value, since Angular's HttpClient captures headers at call time, not
    // per emission.
    expect(postReq.request.headers.get('Idempotency-Key')).toMatch(UUID_V4);
    postReq.flush(okEnvelope({ expense: expense('exp-1'), updatedBudget: null, updatedProjection: {} }));

    httpMock.expectOne((r) => r.method === 'GET' && r.url.endsWith('/expenses')).flush(okEnvelope({ items: [], total: 0 }));
  });

  it('two independent create() calls each receive their own Idempotency-Key', () => {
    store.create(createRequest);
    const firstReq = httpMock.expectOne((r) => r.method === 'POST' && r.url.endsWith('/expenses'));
    const firstKey = firstReq.request.headers.get('Idempotency-Key');
    firstReq.flush(errorEnvelope('VALIDATION_ERROR', 'description'), { status: 400, statusText: 'Bad Request' });

    // Resubmitting after a failed attempt has no cross-call retry mechanism
    // in this store — each create() invocation is an independent submission
    // and must not reuse a previous, already-concluded operation's key.
    store.create(createRequest);
    const secondReq = httpMock.expectOne((r) => r.method === 'POST' && r.url.endsWith('/expenses'));
    const secondKey = secondReq.request.headers.get('Idempotency-Key');
    expect(secondKey).toMatch(UUID_V4);
    expect(secondKey).not.toBe(firstKey);
    secondReq.flush(okEnvelope({ expense: expense('exp-1'), updatedBudget: null, updatedProjection: {} }));

    httpMock.expectOne((r) => r.method === 'GET' && r.url.endsWith('/expenses')).flush(okEnvelope({ items: [], total: 0 }));
  });

  it('update() PUTs to /expenses/{id} and refreshes on success', () => {
    store.update('exp-1', { amount: 2000 });
    expect(store.saving()).toBe(true);

    const putReq = httpMock.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/expenses/exp-1'));
    expect(putReq.request.body).toEqual({ amount: 2000 });
    putReq.flush(okEnvelope({ expense: expense('exp-1'), updatedBudget: null, updatedProjection: {} }));

    expect(store.saving()).toBe(false);
    httpMock.expectOne((r) => r.method === 'GET' && r.url.endsWith('/expenses')).flush(
      okEnvelope({ items: [expense('exp-1')], total: 1 }),
    );
  });

  it('delete() sets deletingId during the call and refreshes the list on success', () => {
    store.load();
    httpMock.expectOne((r) => r.url.endsWith('/expenses')).flush(okEnvelope({ items: [expense('exp-1')], total: 1 }));

    store.delete('exp-1');
    expect(store.deletingId()).toBe('exp-1');

    const deleteReq = httpMock.expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/expenses/exp-1'));
    deleteReq.flush(okEnvelope(null));

    expect(store.deletingId()).toBeNull();
    expect(store.deleteError()).toBeNull();

    httpMock.expectOne((r) => r.method === 'GET' && r.url.endsWith('/expenses')).flush(okEnvelope({ items: [], total: 0 }));
    expect(store.expenses()).toEqual([]);
  });

  it('delete() failure clears deletingId, sets deleteError, and keeps the expense in the list', () => {
    store.load();
    httpMock.expectOne((r) => r.url.endsWith('/expenses')).flush(okEnvelope({ items: [expense('exp-1')], total: 1 }));

    store.delete('exp-1');
    const deleteReq = httpMock.expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/expenses/exp-1'));
    deleteReq.flush(errorEnvelope('INTERNAL_ERROR'), { status: 500, statusText: 'Internal Server Error' });

    expect(store.deletingId()).toBeNull();
    expect(store.deleteError()).toBeTruthy();
    expect(store.expenses().map((e) => e.id)).toEqual(['exp-1']);
    httpMock.expectNone((r) => r.method === 'GET' && r.url.endsWith('/expenses'));
  });
});
