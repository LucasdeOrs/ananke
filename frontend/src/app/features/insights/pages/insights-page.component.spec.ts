import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { errorInterceptor } from '../../../core/interceptors/error.interceptor';
import { InsightsPageComponent } from './insights-page.component';

registerLocaleData(localePt);

describe('InsightsPageComponent', () => {
  let fixture: ComponentFixture<InsightsPageComponent>;
  let httpMock: HttpTestingController;

  const okEnvelope = (data: unknown, recommendations: unknown[] = []) => ({
    success: true,
    data,
    recommendations,
    warnings: [],
  });
  const errorEnvelope = { success: false, errors: [{ code: 'INTERNAL_ERROR', message: 'boom' }] };
  const errorOptions = { status: 500, statusText: 'Internal Server Error' };

  const summary = {
    period: { month: 8, year: 2026 },
    totalSpent: 50000,
    topCategories: [{ categoryId: 'cat-1', amount: 50000, percentageOfTotal: 100 }],
    spendingTrend: { currentTotal: 50000, previousTotal: 40000, changeAmount: 10000, changePercent: 25, byCategory: [] },
    budgetHealth: { totalBudgets: 1, withinLimitCount: 1, approachingLimitCount: 0, exceededCount: 0, totalBudgeted: 100000, totalConsumed: 50000 },
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InsightsPageComponent],
      providers: [provideHttpClient(withInterceptors([errorInterceptor])), provideHttpClientTesting(), provideNoopAnimations()],
    }).compileComponents();

    fixture = TestBed.createComponent(InsightsPageComponent);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('fires the request for the current period on init', () => {
    const now = new Date();
    fixture.detectChanges();

    const req = httpMock.expectOne((r) => r.url.endsWith('/insights/monthly'));
    expect(req.request.params.get('month')).toBe(String(now.getMonth() + 1));
    expect(req.request.params.get('year')).toBe(String(now.getFullYear()));
    req.flush(okEnvelope(summary));
  });

  it('renders all three cards on success', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/insights/monthly')).flush(okEnvelope(summary));
    fixture.detectChanges();

    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector('app-spending-trend-card')).toBeTruthy();
    expect(host.querySelector('app-top-categories-card')).toBeTruthy();
    expect(host.querySelector('app-budget-health-card')).toBeTruthy();
  });

  it('shows the loading state on each card before the response arrives', () => {
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('app-loading-state').length).toBe(3);

    httpMock.expectOne((r) => r.url.endsWith('/insights/monthly')).flush(okEnvelope(summary));
  });

  it('changing the period triggers a fresh load', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/insights/monthly')).flush(okEnvelope(summary));
    fixture.detectChanges();

    fixture.componentInstance['onPeriodChange']('2027-02');

    const req = httpMock.expectOne((r) => r.url.endsWith('/insights/monthly'));
    expect(req.request.params.get('month')).toBe('2');
    expect(req.request.params.get('year')).toBe('2027');
    req.flush(okEnvelope({ ...summary, period: { month: 2, year: 2027 } }));
  });

  it('does not render the recommendations card when there are none', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/insights/monthly')).flush(okEnvelope(summary));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-recommendation-list')).toBeFalsy();
  });

  it('renders recommendations when present', () => {
    fixture.detectChanges();
    const rec = { type: 'SAFE_TO_SPEND', severity: 'info', title: 'On track', description: 'No issues.' };
    httpMock.expectOne((r) => r.url.endsWith('/insights/monthly')).flush(okEnvelope(summary, [rec]));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-recommendation-list')).toBeTruthy();
  });

  it('a failure renders the error state on every card and retry refetches', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/insights/monthly')).flush(errorEnvelope, errorOptions);
    fixture.detectChanges();

    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelectorAll('app-error-state').length).toBe(3);

    const retryButton: HTMLButtonElement = host.querySelector('app-spending-trend-card app-error-state button')!;
    retryButton.click();

    httpMock.expectOne((r) => r.url.endsWith('/insights/monthly')).flush(okEnvelope(summary));
  });
});
