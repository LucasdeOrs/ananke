import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { errorInterceptor } from '../../../core/interceptors/error.interceptor';
import { DashboardPageComponent } from './dashboard-page.component';

registerLocaleData(localePt);

describe('DashboardPageComponent', () => {
  let fixture: ComponentFixture<DashboardPageComponent>;
  let httpMock: HttpTestingController;

  const okEnvelope = (data: unknown) => ({ success: true, data, recommendations: [], warnings: [] });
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

  function flushBaseRequests(options?: { budgetsFail?: boolean }) {
    httpMock.expectOne((r) => r.url.endsWith('/planning/projection')).flush(okEnvelope(projection));
    httpMock.expectOne((r) => r.url.endsWith('/planning/safe-to-spend')).flush(okEnvelope(safeToSpend));
    const budgetsReq = httpMock.expectOne((r) => r.url.endsWith('/budgets'));
    if (options?.budgetsFail) {
      budgetsReq.flush(errorEnvelope, errorOptions);
    } else {
      budgetsReq.flush(okEnvelope({ budgets: [], totalBudget: 0, remainingBudget: 0, utilization: 0 }));
    }
    httpMock.expectOne((r) => r.url.endsWith('/expenses')).flush(okEnvelope({ items: [], total: 0 }));
    httpMock.expectOne((r) => r.url.endsWith('/categories')).flush(okEnvelope({ categories: [] }));
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardPageComponent],
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardPageComponent);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('fires the 4 dashboard requests plus categories on init', () => {
    fixture.detectChanges();

    expect(httpMock.expectOne((r) => r.url.endsWith('/planning/projection')).request.method).toBe('GET');
    expect(httpMock.expectOne((r) => r.url.endsWith('/planning/safe-to-spend')).request.method).toBe('GET');
    expect(httpMock.expectOne((r) => r.url.endsWith('/budgets')).request.method).toBe('GET');
    expect(httpMock.expectOne((r) => r.url.endsWith('/expenses')).request.method).toBe('GET');
    expect(httpMock.expectOne((r) => r.url.endsWith('/categories')).request.method).toBe('GET');
  });

  it('renders all 4 cards', () => {
    fixture.detectChanges();
    flushBaseRequests();
    fixture.detectChanges();

    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector('app-financial-summary-card')).toBeTruthy();
    expect(host.querySelector('app-safe-to-spend-card')).toBeTruthy();
    expect(host.querySelector('app-budget-overview-card')).toBeTruthy();
    expect(host.querySelector('app-recent-expenses-card')).toBeTruthy();
  });

  it('shows loading state before the responses arrive', () => {
    fixture.detectChanges();

    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelectorAll('app-loading-state').length).toBeGreaterThan(0);

    flushBaseRequests();
  });

  it('shows empty states for budgets and recent expenses when both are empty', () => {
    fixture.detectChanges();
    flushBaseRequests();
    fixture.detectChanges();

    const host: HTMLElement = fixture.nativeElement;
    const emptyStates = host.querySelectorAll('app-empty-state');
    expect(emptyStates.length).toBe(2);
  });

  it('a failed budgets request shows an error only in the Budget Overview card, other cards still render', () => {
    fixture.detectChanges();
    flushBaseRequests({ budgetsFail: true });
    fixture.detectChanges();

    const host: HTMLElement = fixture.nativeElement;
    const budgetCard = host.querySelector('app-budget-overview-card')!;
    expect(budgetCard.querySelector('app-error-state')).toBeTruthy();

    const summaryCard = host.querySelector('app-financial-summary-card')!;
    expect(summaryCard.querySelector('app-error-state')).toBeFalsy();
    const safeToSpendCard = host.querySelector('app-safe-to-spend-card')!;
    expect(safeToSpendCard.querySelector('app-error-state')).toBeFalsy();
    const recentExpensesCard = host.querySelector('app-recent-expenses-card')!;
    expect(recentExpensesCard.querySelector('app-error-state')).toBeFalsy();
  });

  it('does not render the recommendations card when no resource returns any', () => {
    fixture.detectChanges();
    flushBaseRequests();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-recommendation-list')).toBeFalsy();
  });

  it('renders the recommendations card with the union of all resources, deduplicated', () => {
    fixture.detectChanges();

    const budgetWarning = { type: 'BUDGET_WARNING', severity: 'warning', title: 'Nearing limit', description: 'Shopping at 85%.', categoryId: 'cat-1' };
    const goalAtRisk = { type: 'GOAL_AT_RISK', severity: 'warning', title: 'Goal at risk', description: 'Below target.' };

    httpMock
      .expectOne((r) => r.url.endsWith('/planning/projection'))
      .flush({ success: true, data: projection, recommendations: [goalAtRisk], warnings: [] });
    httpMock
      .expectOne((r) => r.url.endsWith('/planning/safe-to-spend'))
      .flush({ success: true, data: safeToSpend, recommendations: [], warnings: [] });
    httpMock
      .expectOne((r) => r.url.endsWith('/budgets'))
      .flush({
        success: true,
        data: { budgets: [], totalBudget: 0, remainingBudget: 0, utilization: 0 },
        // Same BUDGET_WARNING/cat-1 duplicated across two sources — must be deduplicated.
        recommendations: [budgetWarning, budgetWarning],
        warnings: [],
      });
    httpMock.expectOne((r) => r.url.endsWith('/expenses')).flush(okEnvelope({ items: [], total: 0 }));
    httpMock.expectOne((r) => r.url.endsWith('/categories')).flush(okEnvelope({ categories: [] }));
    fixture.detectChanges();

    const items = fixture.nativeElement.querySelectorAll('.recommendation-list__item');
    expect(items.length).toBe(2);
  });

  it('renders quick-action links to the existing routes', () => {
    fixture.detectChanges();
    flushBaseRequests();
    fixture.detectChanges();

    const hrefs = Array.from(fixture.nativeElement.querySelectorAll('a[routerLink]')).map((el) =>
      (el as HTMLElement).getAttribute('routerLink'),
    );
    expect(hrefs).toEqual(['/expenses', '/budgets', '/planning', '/simulations']);
  });
});
