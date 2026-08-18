import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { errorInterceptor } from '../../../core/interceptors/error.interceptor';
import { PlanningPageComponent } from './planning-page.component';

registerLocaleData(localePt);

describe('PlanningPageComponent', () => {
  let fixture: ComponentFixture<PlanningPageComponent>;
  let httpMock: HttpTestingController;

  const okEnvelope = (data: unknown, recommendations: unknown[] = []) => ({
    success: true,
    data,
    recommendations,
    warnings: [],
  });
  const errorEnvelope = { success: false, errors: [{ code: 'INTERNAL_ERROR', message: 'boom' }] };
  const errorOptions = { status: 500, statusText: 'Internal Server Error' };

  const projection = {
    period: { month: 8, year: 2026 },
    monthlyIncome: 500000,
    investmentTarget: 50000,
    totalSpent: 100000,
    remainingBalance: 400000,
    projectedInvestment: 400000,
    categories: [],
  };
  const safeToSpend = {
    period: { month: 8, year: 2026 },
    safeSpendingLimit: 350000,
    projectedInvestment: 400000,
    projectedBalance: 400000,
    confidence: 'high',
  };

  function flushBoth(options?: { projectionRecs?: unknown[]; safeToSpendRecs?: unknown[]; projectionFails?: boolean; safeToSpendFails?: boolean }) {
    const projectionReq = httpMock.expectOne((r) => r.url.endsWith('/planning/projection'));
    if (options?.projectionFails) {
      projectionReq.flush(errorEnvelope, errorOptions);
    } else {
      projectionReq.flush(okEnvelope(projection, options?.projectionRecs ?? []));
    }

    const safeToSpendReq = httpMock.expectOne((r) => r.url.endsWith('/planning/safe-to-spend'));
    if (options?.safeToSpendFails) {
      safeToSpendReq.flush(errorEnvelope, errorOptions);
    } else {
      safeToSpendReq.flush(okEnvelope(safeToSpend, options?.safeToSpendRecs ?? []));
    }
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PlanningPageComponent],
      providers: [provideHttpClient(withInterceptors([errorInterceptor])), provideHttpClientTesting(), provideNoopAnimations()],
    }).compileComponents();

    fixture = TestBed.createComponent(PlanningPageComponent);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('fires both planning requests for the current period on init', () => {
    const now = new Date();
    fixture.detectChanges();

    const projectionReq = httpMock.expectOne((r) => r.url.endsWith('/planning/projection'));
    expect(projectionReq.request.params.get('month')).toBe(String(now.getMonth() + 1));
    expect(projectionReq.request.params.get('year')).toBe(String(now.getFullYear()));
    projectionReq.flush(okEnvelope(projection));

    httpMock.expectOne((r) => r.url.endsWith('/planning/safe-to-spend')).flush(okEnvelope(safeToSpend));
  });

  it('renders both cards on success', () => {
    fixture.detectChanges();
    flushBoth();
    fixture.detectChanges();

    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector('app-financial-summary-card')).toBeTruthy();
    expect(host.querySelector('app-safe-to-spend-card')).toBeTruthy();
  });

  it('shows the loading state on each card before the responses arrive', () => {
    fixture.detectChanges();

    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelectorAll('app-loading-state').length).toBe(2);

    flushBoth();
  });

  it('changing the period triggers a fresh load for both endpoints', () => {
    fixture.detectChanges();
    flushBoth();
    fixture.detectChanges();

    fixture.componentInstance['onPeriodChange']('2027-02');

    const projectionReq = httpMock.expectOne((r) => r.url.endsWith('/planning/projection'));
    expect(projectionReq.request.params.get('month')).toBe('2');
    expect(projectionReq.request.params.get('year')).toBe('2027');
    projectionReq.flush(okEnvelope({ ...projection, period: { month: 2, year: 2027 } }));

    const safeToSpendReq = httpMock.expectOne((r) => r.url.endsWith('/planning/safe-to-spend'));
    expect(safeToSpendReq.request.params.get('month')).toBe('2');
    expect(safeToSpendReq.request.params.get('year')).toBe('2027');
    safeToSpendReq.flush(okEnvelope({ ...safeToSpend, period: { month: 2, year: 2027 } }));
  });

  it('does not render the recommendations card when neither endpoint returns any', () => {
    fixture.detectChanges();
    flushBoth();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-recommendation-list')).toBeFalsy();
  });

  it('renders recommendations only when present, deduplicated when identical across both endpoints', () => {
    fixture.detectChanges();
    const rec = { type: 'SAFE_TO_SPEND', severity: 'info', title: 'On track', description: 'No issues.' };
    flushBoth({ projectionRecs: [rec], safeToSpendRecs: [rec] });
    fixture.detectChanges();

    const items = fixture.nativeElement.querySelectorAll('.recommendation-list__item');
    expect(items.length).toBe(1);
  });

  it('a failure in projection still renders the safe-to-spend card', () => {
    fixture.detectChanges();
    flushBoth({ projectionFails: true });
    fixture.detectChanges();

    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector('app-financial-summary-card')!.querySelector('app-error-state')).toBeTruthy();
    expect(host.querySelector('app-safe-to-spend-card')!.querySelector('app-error-state')).toBeFalsy();
    expect(host.querySelector('app-safe-to-spend-card')!.textContent).toContain('3.500,00');
  });

  it('a failure in safe-to-spend still renders the financial summary card', () => {
    fixture.detectChanges();
    flushBoth({ safeToSpendFails: true });
    fixture.detectChanges();

    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector('app-safe-to-spend-card')!.querySelector('app-error-state')).toBeTruthy();
    expect(host.querySelector('app-financial-summary-card')!.querySelector('app-error-state')).toBeFalsy();
    expect(host.querySelector('app-financial-summary-card')!.textContent).toContain('5.000,00');
  });
});
