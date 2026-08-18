import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { errorInterceptor } from '../../../core/interceptors/error.interceptor';
import { CategoriesService } from '../../../core/services/categories.service';
import { CategoryStore } from './category.store';

describe('CategoryStore', () => {
  let store: CategoryStore;
  let httpMock: HttpTestingController;
  let categoriesServiceRefresh: jasmine.Spy;

  const okEnvelope = (data: unknown) => ({ success: true, data, recommendations: [], warnings: [] });
  const errorEnvelope = (code: string, field?: string) => ({
    success: false,
    errors: [{ code, message: 'boom', field }],
  });
  const category = (id: string, name: string) => ({ id, name });

  beforeEach(() => {
    categoriesServiceRefresh = jasmine.createSpy('refresh');

    TestBed.configureTestingModule({
      providers: [
        CategoryStore,
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        { provide: CategoriesService, useValue: { refresh: categoriesServiceRefresh } },
      ],
    });
    store = TestBed.inject(CategoryStore);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('starts empty, not loading, no mutation in flight', () => {
    expect(store.categories()).toEqual([]);
    expect(store.loading()).toBe(false);
    expect(store.error()).toBeNull();
    expect(store.isEmpty()).toBe(true);
    expect(store.saving()).toBe(false);
    expect(store.saveError()).toBeNull();
    expect(store.deletingId()).toBeNull();
    expect(store.deleteError()).toBeNull();
  });

  it('load() populates categories on success', () => {
    store.load();
    expect(store.loading()).toBe(true);

    httpMock.expectOne((r) => r.url.endsWith('/categories')).flush(okEnvelope({ categories: [category('cat-1', 'Food')] }));

    expect(store.loading()).toBe(false);
    expect(store.categories()).toEqual([{ id: 'cat-1', name: 'Food' }]);
    expect(store.isEmpty()).toBe(false);
  });

  it('load() sets a friendly error message and stops loading on failure', () => {
    store.load();
    httpMock.expectOne((r) => r.url.endsWith('/categories')).flush(errorEnvelope('INTERNAL_ERROR'), {
      status: 500,
      statusText: 'Internal Server Error',
    });

    expect(store.loading()).toBe(false);
    expect(store.error()).toBeTruthy();
    expect(store.categories()).toEqual([]);
  });

  it('create() POSTs, reloads the list, and refreshes the CategoriesService cache on success', () => {
    store.create({ name: 'Groceries' });
    expect(store.saving()).toBe(true);

    const postReq = httpMock.expectOne((r) => r.method === 'POST' && r.url.endsWith('/categories'));
    expect(postReq.request.body).toEqual({ name: 'Groceries' });
    postReq.flush(okEnvelope(category('cat-1', 'Groceries')));

    expect(store.saving()).toBe(false);
    expect(store.saveError()).toBeNull();

    const refreshReq = httpMock.expectOne((r) => r.method === 'GET' && r.url.endsWith('/categories'));
    refreshReq.flush(okEnvelope({ categories: [category('cat-1', 'Groceries')] }));
    expect(store.categories()).toEqual([{ id: 'cat-1', name: 'Groceries' }]);
    expect(categoriesServiceRefresh).toHaveBeenCalled();
  });

  it('create() failure preserves the field-level ApiError and does not touch the already-loaded list', () => {
    store.load();
    httpMock.expectOne((r) => r.url.endsWith('/categories')).flush(okEnvelope({ categories: [category('cat-1', 'Food')] }));

    store.create({ name: 'Food' });
    const postReq = httpMock.expectOne((r) => r.method === 'POST' && r.url.endsWith('/categories'));
    postReq.flush(errorEnvelope('CATEGORY_ALREADY_EXISTS', 'name'), { status: 409, statusText: 'Conflict' });

    expect(store.saving()).toBe(false);
    expect(store.saveError()?.field).toBe('name');
    expect(store.categories().length).toBe(1); // untouched
    expect(categoriesServiceRefresh).not.toHaveBeenCalled();
    httpMock.expectNone((r) => r.method === 'GET' && r.url.endsWith('/categories'));
  });

  it('update() PUTs to /categories/{id}, reloads the list, and refreshes the cache on success', () => {
    store.update('cat-1', { name: 'Food' });
    expect(store.saving()).toBe(true);

    const putReq = httpMock.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/categories/cat-1'));
    expect(putReq.request.body).toEqual({ name: 'Food' });
    putReq.flush(okEnvelope(category('cat-1', 'Food')));

    expect(store.saving()).toBe(false);
    httpMock.expectOne((r) => r.method === 'GET' && r.url.endsWith('/categories')).flush(okEnvelope({ categories: [category('cat-1', 'Food')] }));
    expect(categoriesServiceRefresh).toHaveBeenCalled();
  });

  it('update() failure preserves the ApiError and leaves the list untouched', () => {
    store.load();
    httpMock.expectOne((r) => r.url.endsWith('/categories')).flush(okEnvelope({ categories: [category('cat-1', 'Food')] }));

    store.update('missing', { name: 'Food' });
    const putReq = httpMock.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/categories/missing'));
    putReq.flush(errorEnvelope('CATEGORY_NOT_FOUND', 'categoryId'), { status: 404, statusText: 'Not Found' });

    expect(store.saving()).toBe(false);
    expect(store.saveError()?.field).toBe('categoryId');
    expect(store.categories().length).toBe(1);
    expect(categoriesServiceRefresh).not.toHaveBeenCalled();
    httpMock.expectNone((r) => r.method === 'GET' && r.url.endsWith('/categories'));
  });

  it('delete() sets deletingId during the call, reloads the list, and refreshes the cache on success', () => {
    store.load();
    httpMock.expectOne((r) => r.url.endsWith('/categories')).flush(okEnvelope({ categories: [category('cat-1', 'Groceries')] }));

    store.delete('cat-1');
    expect(store.deletingId()).toBe('cat-1');

    const deleteReq = httpMock.expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/categories/cat-1'));
    deleteReq.flush(okEnvelope(null));

    expect(store.deletingId()).toBeNull();
    expect(store.deleteError()).toBeNull();

    httpMock.expectOne((r) => r.method === 'GET' && r.url.endsWith('/categories')).flush(okEnvelope({ categories: [] }));
    expect(store.categories()).toEqual([]);
    expect(categoriesServiceRefresh).toHaveBeenCalled();
  });

  it('delete() failure (CATEGORY_IN_USE) clears deletingId, sets deleteError, and keeps the category in the list', () => {
    store.load();
    httpMock.expectOne((r) => r.url.endsWith('/categories')).flush(okEnvelope({ categories: [category('cat-1', 'Groceries')] }));

    store.delete('cat-1');
    const deleteReq = httpMock.expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/categories/cat-1'));
    deleteReq.flush(errorEnvelope('CATEGORY_IN_USE'), { status: 422, statusText: 'Unprocessable Entity' });

    expect(store.deletingId()).toBeNull();
    expect(store.deleteError()?.code).toBe('CATEGORY_IN_USE');
    expect(store.categories().map((c) => c.id)).toEqual(['cat-1']);
    expect(categoriesServiceRefresh).not.toHaveBeenCalled();
    httpMock.expectNone((r) => r.method === 'GET' && r.url.endsWith('/categories'));
  });

  it('delete() failure (CATEGORY_IS_DEFAULT) surfaces a distinct error code, keeping the category in the list', () => {
    store.load();
    httpMock.expectOne((r) => r.url.endsWith('/categories')).flush(okEnvelope({ categories: [category('cat-1', 'Food')] }));

    store.delete('cat-1');
    const deleteReq = httpMock.expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/categories/cat-1'));
    deleteReq.flush(errorEnvelope('CATEGORY_IS_DEFAULT'), { status: 422, statusText: 'Unprocessable Entity' });

    expect(store.deleteError()?.code).toBe('CATEGORY_IS_DEFAULT');
    expect(store.categories().length).toBe(1);
  });
});
