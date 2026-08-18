import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ApiError } from '../models';
import { errorInterceptor } from './error.interceptor';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([errorInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('maps the backend standard error envelope into a normalized ApiError', (done) => {
    http.get('/expenses/unknown').subscribe({
      error: (error: ApiError) => {
        expect(error.status).toBe(404);
        expect(error.code).toBe('EXPENSE_NOT_FOUND');
        expect(error.message).toBe('Expense not found.');
        expect(error.friendlyMessage).toContain("couldn't find");
        done();
      },
    });

    const req = httpMock.expectOne('/expenses/unknown');
    req.flush(
      { success: false, errors: [{ code: 'EXPENSE_NOT_FOUND', message: 'Expense not found.' }] },
      { status: 404, statusText: 'Not Found' },
    );
  });

  it('carries the field from a validation error, when present', (done) => {
    http.post('/expenses', {}).subscribe({
      error: (error: ApiError) => {
        expect(error.code).toBe('VALIDATION_ERROR');
        expect(error.field).toBe('amount');
        done();
      },
    });

    const req = httpMock.expectOne('/expenses');
    req.flush(
      { success: false, errors: [{ code: 'VALIDATION_ERROR', message: 'Amount is required.', field: 'amount' }] },
      { status: 400, statusText: 'Bad Request' },
    );
  });

  it('maps a 429 to a rate-limit friendly message', (done) => {
    http.post('/chat', {}).subscribe({
      error: (error: ApiError) => {
        expect(error.status).toBe(429);
        expect(error.friendlyMessage).toContain('too quickly');
        done();
      },
    });

    const req = httpMock.expectOne('/chat');
    req.flush(
      { success: false, errors: [{ code: 'RATE_LIMIT_EXCEEDED', message: 'Too Many Requests' }] },
      { status: 429, statusText: 'Too Many Requests' },
    );
  });

  it('falls back to a NETWORK_ERROR code when there is no contract body to read', (done) => {
    http.get('/health').subscribe({
      error: (error: ApiError) => {
        expect(error.code).toBe('NETWORK_ERROR');
        done();
      },
    });

    const req = httpMock.expectOne('/health');
    req.error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });
  });
});
