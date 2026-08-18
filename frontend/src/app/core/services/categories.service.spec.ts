import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { errorInterceptor } from '../interceptors/error.interceptor';
import { CategoriesService } from './categories.service';

describe('CategoriesService', () => {
  let service: CategoriesService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([errorInterceptor])), provideHttpClientTesting()],
    });
    service = TestBed.inject(CategoriesService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('starts empty, not loading', () => {
    expect(service.categories()).toEqual([]);
    expect(service.loading()).toBe(false);
    expect(service.error()).toBeNull();
  });

  it('sets loading while the request is in flight, then populates categories on success', () => {
    service.load();
    expect(service.loading()).toBe(true);

    const req = httpMock.expectOne((r) => r.url.endsWith('/categories'));
    req.flush({
      success: true,
      data: { categories: [{ id: 'cat-1', name: 'Food' }] },
      recommendations: [],
      warnings: [],
    });

    expect(service.loading()).toBe(false);
    expect(service.categories()).toEqual([{ id: 'cat-1', name: 'Food' }]);
    expect(service.error()).toBeNull();
  });

  it('does not fire a second request once already loaded (cache)', () => {
    service.load();
    const req = httpMock.expectOne((r) => r.url.endsWith('/categories'));
    req.flush({
      success: true,
      data: { categories: [{ id: 'cat-1', name: 'Food' }] },
      recommendations: [],
      warnings: [],
    });

    service.load();
    const pendingRequests = httpMock.match((r) => r.url.endsWith('/categories'));
    expect(pendingRequests.length).toBe(0);
  });

  it('does not fire a second request while one is already in flight', () => {
    service.load();
    httpMock.expectOne((r) => r.url.endsWith('/categories'));

    service.load();
    const pendingRequests = httpMock.match((r) => r.url.endsWith('/categories'));
    expect(pendingRequests.length).toBe(0);
  });

  it('sets a friendly error message and stops loading when the request fails', () => {
    service.load();

    const req = httpMock.expectOne((r) => r.url.endsWith('/categories'));
    req.flush(
      { success: false, errors: [{ code: 'INTERNAL_ERROR', message: 'boom' }] },
      { status: 500, statusText: 'Internal Server Error' },
    );

    expect(service.loading()).toBe(false);
    expect(service.error()).toBeTruthy();
    expect(service.categories()).toEqual([]);
  });

  it('nameFor() returns the known name once loaded', () => {
    service.load();
    const req = httpMock.expectOne((r) => r.url.endsWith('/categories'));
    req.flush({
      success: true,
      data: { categories: [{ id: 'cat-1', name: 'Food' }] },
      recommendations: [],
      warnings: [],
    });

    expect(service.nameFor('cat-1')).toBe('Food');
  });

  it('nameFor() falls back to the categoryId when the category is unknown', () => {
    expect(service.nameFor('cat-unknown')).toBe('cat-unknown');
  });

  it('refresh() forces a new GET even when already loaded, replacing the cached categories', () => {
    service.load();
    httpMock.expectOne((r) => r.url.endsWith('/categories')).flush({
      success: true,
      data: { categories: [{ id: 'cat-1', name: 'Food' }] },
      recommendations: [],
      warnings: [],
    });

    service.refresh();
    const req = httpMock.expectOne((r) => r.url.endsWith('/categories'));
    req.flush({
      success: true,
      data: { categories: [{ id: 'cat-1', name: 'Food' }, { id: 'cat-2', name: 'Groceries' }] },
      recommendations: [],
      warnings: [],
    });

    expect(service.categories()).toEqual([{ id: 'cat-1', name: 'Food' }, { id: 'cat-2', name: 'Groceries' }]);
  });

  it('refresh() does not fire a second request while one is already in flight', () => {
    service.refresh();
    httpMock.expectOne((r) => r.url.endsWith('/categories'));

    service.refresh();
    const pendingRequests = httpMock.match((r) => r.url.endsWith('/categories'));
    expect(pendingRequests.length).toBe(0);
  });
});
