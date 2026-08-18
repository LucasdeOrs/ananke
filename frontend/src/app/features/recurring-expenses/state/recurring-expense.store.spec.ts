import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { errorInterceptor } from '../../../core/interceptors/error.interceptor';
import { RecurringExpenseStore } from './recurring-expense.store';

describe('RecurringExpenseStore', () => {
  let store: RecurringExpenseStore;
  let httpMock: HttpTestingController;

  const okEnvelope = (data: unknown) => ({ success: true, data, recommendations: [], warnings: [] });
  const errorEnvelope = (code: string, field?: string) => ({
    success: false,
    errors: [{ code, message: 'boom', field }],
  });
  const recurringExpense = (id: string, overrides: Partial<Record<string, unknown>> = {}) => ({
    id,
    categoryId: 'category-1',
    description: 'Netflix',
    amount: 4990,
    frequency: 'monthly',
    startDate: '2026-01-10T00:00:00.000Z',
    ...overrides,
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        RecurringExpenseStore,
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    store = TestBed.inject(RecurringExpenseStore);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('starts empty and not loading', () => {
    expect(store.recurringExpenses()).toEqual([]);
    expect(store.loading()).toBe(false);
    expect(store.error()).toBeNull();
    expect(store.saving()).toBe(false);
    expect(store.saveError()).toBeNull();
    expect(store.deletingId()).toBeNull();
    expect(store.deleteError()).toBeNull();
  });

  it('load() requests the full unfiltered list', () => {
    store.load();

    const req = httpMock.expectOne((r) => r.url.endsWith('/recurring-expenses'));
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys().length).toBe(0);
    req.flush(okEnvelope({ recurringExpenses: [] }));
  });

  it('populates recurringExpenses on success', () => {
    store.load();
    httpMock
      .expectOne((r) => r.url.endsWith('/recurring-expenses'))
      .flush(okEnvelope({ recurringExpenses: [recurringExpense('r1')] }));

    expect(store.recurringExpenses().length).toBe(1);
    expect(store.loading()).toBe(false);
    expect(store.isEmpty()).toBe(false);
  });

  it('sets a friendly error message and stops loading on failure', () => {
    store.load();
    httpMock
      .expectOne((r) => r.url.endsWith('/recurring-expenses'))
      .flush(errorEnvelope('INTERNAL_ERROR'), { status: 500, statusText: 'Internal Server Error' });

    expect(store.loading()).toBe(false);
    expect(store.error()).toBeTruthy();
    expect(store.recurringExpenses()).toEqual([]);
  });

  it('create() POSTs and refreshes the list on success', () => {
    store.load();
    httpMock.expectOne((r) => r.url.endsWith('/recurring-expenses')).flush(okEnvelope({ recurringExpenses: [] }));

    const request = {
      categoryId: 'category-1',
      description: 'Netflix',
      amount: 4990,
      frequency: 'monthly',
      startDate: '2026-01-10T00:00:00.000Z',
    };
    store.create(request);
    expect(store.saving()).toBe(true);

    const postReq = httpMock.expectOne((r) => r.method === 'POST' && r.url.endsWith('/recurring-expenses'));
    expect(postReq.request.body).toEqual(request);
    postReq.flush(okEnvelope(recurringExpense('r1')));

    expect(store.saving()).toBe(false);
    expect(store.saveError()).toBeNull();

    httpMock
      .expectOne((r) => r.method === 'GET' && r.url.endsWith('/recurring-expenses'))
      .flush(okEnvelope({ recurringExpenses: [recurringExpense('r1')] }));
  });

  it('create() failure preserves the field-level ApiError and does not touch the already-loaded list', () => {
    store.load();
    httpMock
      .expectOne((r) => r.url.endsWith('/recurring-expenses'))
      .flush(okEnvelope({ recurringExpenses: [recurringExpense('r1')] }));

    store.create({ categoryId: '', description: 'x', amount: 100, frequency: 'monthly', startDate: '2026-01-01' });
    const postReq = httpMock.expectOne((r) => r.method === 'POST' && r.url.endsWith('/recurring-expenses'));
    postReq.flush(errorEnvelope('CATEGORY_NOT_FOUND', 'categoryId'), { status: 404, statusText: 'Not Found' });

    expect(store.saving()).toBe(false);
    expect(store.saveError()?.field).toBe('categoryId');
    expect(store.recurringExpenses().length).toBe(1); // untouched
    httpMock.expectNone((r) => r.method === 'GET' && r.url.endsWith('/recurring-expenses'));
  });

  it('update() PUTs to /recurring-expenses/{id} and refreshes on success', () => {
    store.load();
    httpMock
      .expectOne((r) => r.url.endsWith('/recurring-expenses'))
      .flush(okEnvelope({ recurringExpenses: [recurringExpense('r1')] }));

    store.update('r1', { amount: 5990 });
    expect(store.saving()).toBe(true);

    const putReq = httpMock.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/recurring-expenses/r1'));
    expect(putReq.request.body).toEqual({ amount: 5990 });
    putReq.flush(okEnvelope(recurringExpense('r1', { amount: 5990 })));

    expect(store.saving()).toBe(false);
    httpMock
      .expectOne((r) => r.method === 'GET' && r.url.endsWith('/recurring-expenses'))
      .flush(okEnvelope({ recurringExpenses: [recurringExpense('r1', { amount: 5990 })] }));
  });

  it('update() failure preserves the ApiError and leaves the list untouched', () => {
    store.load();
    httpMock
      .expectOne((r) => r.url.endsWith('/recurring-expenses'))
      .flush(okEnvelope({ recurringExpenses: [recurringExpense('r1')] }));

    store.update('missing', { amount: 1000 });
    const putReq = httpMock.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/recurring-expenses/missing'));
    putReq.flush(errorEnvelope('RECURRING_EXPENSE_NOT_FOUND'), { status: 404, statusText: 'Not Found' });

    expect(store.saving()).toBe(false);
    expect(store.saveError()).toBeTruthy();
    expect(store.recurringExpenses().length).toBe(1);
    httpMock.expectNone((r) => r.method === 'GET' && r.url.endsWith('/recurring-expenses'));
  });

  it('delete() sets deletingId during the call and refreshes the list on success', () => {
    store.load();
    httpMock
      .expectOne((r) => r.url.endsWith('/recurring-expenses'))
      .flush(okEnvelope({ recurringExpenses: [recurringExpense('r1')] }));

    store.delete('r1');
    expect(store.deletingId()).toBe('r1');

    const deleteReq = httpMock.expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/recurring-expenses/r1'));
    deleteReq.flush(okEnvelope(null));

    expect(store.deletingId()).toBeNull();
    expect(store.deleteError()).toBeNull();

    httpMock
      .expectOne((r) => r.method === 'GET' && r.url.endsWith('/recurring-expenses'))
      .flush(okEnvelope({ recurringExpenses: [] }));
    expect(store.recurringExpenses()).toEqual([]);
  });

  it('delete() failure clears deletingId, sets deleteError, and keeps the item in the list', () => {
    store.load();
    httpMock
      .expectOne((r) => r.url.endsWith('/recurring-expenses'))
      .flush(okEnvelope({ recurringExpenses: [recurringExpense('r1')] }));

    store.delete('r1');
    const deleteReq = httpMock.expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/recurring-expenses/r1'));
    deleteReq.flush(errorEnvelope('RECURRING_EXPENSE_NOT_FOUND'), { status: 404, statusText: 'Not Found' });

    expect(store.deletingId()).toBeNull();
    expect(store.deleteError()).toBeTruthy();
    expect(store.recurringExpenses().map((r) => r.id)).toEqual(['r1']);
    httpMock.expectNone((r) => r.method === 'GET' && r.url.endsWith('/recurring-expenses'));
  });
});
