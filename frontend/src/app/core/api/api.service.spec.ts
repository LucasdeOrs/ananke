import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../config/api.config';
import { ApiService } from './api.service';

describe('ApiService', () => {
  let service: ApiService;
  let httpMock: HttpTestingController;
  const baseUrl = 'http://localhost:3001/api/v1';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: baseUrl }],
    });
    service = TestBed.inject(ApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('unwraps the success envelope on GET, exposing data/recommendations/warnings as siblings', (done) => {
    service.get<{ id: string }>('/categories').subscribe((result) => {
      expect(result.data).toEqual({ id: 'cat-1' });
      expect(result.recommendations).toEqual([]);
      expect(result.warnings).toEqual([]);
      done();
    });

    const req = httpMock.expectOne(`${baseUrl}/categories`);
    expect(req.request.method).toBe('GET');
    req.flush({ success: true, data: { id: 'cat-1' }, recommendations: [], warnings: [] });
  });

  it('builds the URL from the injected base URL and sends the body on POST', (done) => {
    service.post<{ ok: boolean }>('/expenses', { description: 'x' }).subscribe((result) => {
      expect(result.data).toEqual({ ok: true });
      done();
    });

    const req = httpMock.expectOne(`${baseUrl}/expenses`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ description: 'x' });
    req.flush({ success: true, data: { ok: true }, recommendations: [], warnings: [] });
  });

  it('surfaces recommendations returned alongside data, not nested inside it', (done) => {
    service.get<{ id: string }>('/budgets').subscribe((result) => {
      expect(result.recommendations).toEqual([
        { type: 'BUDGET_EXCEEDED', severity: 'critical', title: 't', description: 'd' },
      ]);
      done();
    });

    const req = httpMock.expectOne(`${baseUrl}/budgets`);
    req.flush({
      success: true,
      data: { id: 'budget-1' },
      recommendations: [{ type: 'BUDGET_EXCEEDED', severity: 'critical', title: 't', description: 'd' }],
      warnings: [],
    });
  });

  it('sends query params, omitting undefined values', (done) => {
    service.get('/expenses', { params: { month: 8, year: undefined } }).subscribe(() => done());

    const req = httpMock.expectOne(`${baseUrl}/expenses?month=8`);
    expect(req.request.params.get('month')).toBe('8');
    expect(req.request.params.has('year')).toBe(false);
    req.flush({ success: true, data: {}, recommendations: [], warnings: [] });
  });

  it('sends the body on PUT and DELETE requests correctly', (done) => {
    service.put<{ ok: boolean }>('/budgets/1', { limitAmount: 100 }).subscribe(() => {
      service.delete('/expenses/1').subscribe(() => done());

      const deleteReq = httpMock.expectOne(`${baseUrl}/expenses/1`);
      expect(deleteReq.request.method).toBe('DELETE');
      deleteReq.flush({ success: true, data: null, recommendations: [], warnings: [] });
    });

    const putReq = httpMock.expectOne(`${baseUrl}/budgets/1`);
    expect(putReq.request.method).toBe('PUT');
    expect(putReq.request.body).toEqual({ limitAmount: 100 });
    putReq.flush({ success: true, data: { ok: true }, recommendations: [], warnings: [] });
  });
});
