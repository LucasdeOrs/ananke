import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { errorInterceptor } from '../../../core/interceptors/error.interceptor';
import { ProfileStore } from './profile.store';

describe('ProfileStore', () => {
  let store: ProfileStore;
  let httpMock: HttpTestingController;

  const okEnvelope = (data: unknown) => ({ success: true, data, recommendations: [], warnings: [] });
  const profile = {
    monthlyIncome: 500000,
    investmentGoal: 100000,
    currency: 'BRL',
    timezone: 'America/Sao_Paulo',
    updatedAt: '2026-08-01T00:00:00Z',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ProfileStore, provideHttpClient(withInterceptors([errorInterceptor])), provideHttpClientTesting()],
    });
    store = TestBed.inject(ProfileStore);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('starts with no profile, not loading, no mutation in flight', () => {
    expect(store.profile()).toBeNull();
    expect(store.loading()).toBe(false);
    expect(store.error()).toBeNull();
    expect(store.saving()).toBe(false);
    expect(store.saveError()).toBeNull();
  });

  it('load() sets loading, then populates profile on success', () => {
    store.load();
    expect(store.loading()).toBe(true);

    httpMock.expectOne((r) => r.method === 'GET' && r.url.endsWith('/profile')).flush(okEnvelope(profile));

    expect(store.loading()).toBe(false);
    expect(store.profile()).toEqual(profile);
    expect(store.error()).toBeNull();
  });

  it('load() sets a friendly error message and stops loading on failure', () => {
    store.load();

    httpMock
      .expectOne((r) => r.url.endsWith('/profile'))
      .flush(
        { success: false, errors: [{ code: 'FINANCIAL_PROFILE_NOT_FOUND', message: 'boom' }] },
        { status: 404, statusText: 'Not Found' },
      );

    expect(store.loading()).toBe(false);
    expect(store.error()).toBeTruthy();
    expect(store.profile()).toBeNull();
  });

  it('update() PUTs and sets profile directly from the response — no extra GET', () => {
    store.load();
    httpMock.expectOne((r) => r.method === 'GET' && r.url.endsWith('/profile')).flush(okEnvelope(profile));

    const request = { monthlyIncome: 600000, investmentGoal: 150000, currency: 'BRL', timezone: 'America/Sao_Paulo' };
    store.update(request);
    expect(store.saving()).toBe(true);

    const putReq = httpMock.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/profile'));
    expect(putReq.request.body).toEqual(request);
    const updated = { ...profile, monthlyIncome: 600000, investmentGoal: 150000 };
    putReq.flush(okEnvelope(updated));

    expect(store.saving()).toBe(false);
    expect(store.saveError()).toBeNull();
    expect(store.profile()).toEqual(updated);

    // No second HTTP call — the PUT response is the new source of truth.
    httpMock.expectNone((r) => r.method === 'GET' && r.url.endsWith('/profile'));
  });

  it('update() failure preserves the ApiError and leaves the already-loaded profile untouched', () => {
    store.load();
    httpMock.expectOne((r) => r.method === 'GET' && r.url.endsWith('/profile')).flush(okEnvelope(profile));

    store.update({ monthlyIncome: -100 });
    const putReq = httpMock.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/profile'));
    // Realistic backend shape: class-validator's default 400 response has
    // no `field` (verified against main.ts's plain ValidationPipe, no
    // custom exceptionFactory) — do not fabricate one here.
    putReq.flush(
      { success: false, errors: [{ code: 'VALIDATION_ERROR', message: 'monthlyIncome must not be less than 0' }] },
      { status: 400, statusText: 'Bad Request' },
    );

    expect(store.saving()).toBe(false);
    expect(store.saveError()?.code).toBe('VALIDATION_ERROR');
    expect(store.saveError()?.field).toBeUndefined();
    expect(store.profile()).toEqual(profile); // untouched
  });
});
