import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { errorInterceptor } from '../../../core/interceptors/error.interceptor';
import { Recommendation } from '../../../core/models';
import { DashboardStore } from './dashboard.store';

describe('DashboardStore', () => {
  let store: DashboardStore;
  let httpMock: HttpTestingController;

  const okEnvelope = (data: unknown) => ({ success: true, data, recommendations: [], warnings: [] });
  const errorEnvelope = { success: false, errors: [{ code: 'INTERNAL_ERROR', message: 'boom' }] };
  const errorOptions = { status: 500, statusText: 'Internal Server Error' };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [DashboardStore, provideHttpClient(withInterceptors([errorInterceptor])), provideHttpClientTesting()],
    });
    store = TestBed.inject(DashboardStore);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('starts with all 4 resources empty and not loading', () => {
    expect(store.summary()).toBeNull();
    expect(store.summaryLoading()).toBe(false);
    expect(store.summaryError()).toBeNull();

    expect(store.safeToSpend()).toBeNull();
    expect(store.safeToSpendLoading()).toBe(false);
    expect(store.safeToSpendError()).toBeNull();

    expect(store.budgets()).toBeNull();
    expect(store.budgetsLoading()).toBe(false);
    expect(store.budgetsError()).toBeNull();

    expect(store.recentExpenses()).toEqual([]);
    expect(store.recentExpensesLoading()).toBe(false);
    expect(store.recentExpensesError()).toBeNull();
  });

  it('refresh() fires all 4 requests independently and in parallel', () => {
    store.refresh();

    expect(store.summaryLoading()).toBe(true);
    expect(store.safeToSpendLoading()).toBe(true);
    expect(store.budgetsLoading()).toBe(true);
    expect(store.recentExpensesLoading()).toBe(true);

    httpMock.expectOne((r) => r.url.endsWith('/planning/projection')).flush(
      okEnvelope({
        period: { month: 8, year: 2026 },
        monthlyIncome: 500000,
        investmentTarget: 50000,
        totalSpent: 100000,
        remainingBalance: 400000,
        projectedInvestment: 400000,
        categories: [],
      }),
    );
    httpMock
      .expectOne((r) => r.url.endsWith('/planning/safe-to-spend'))
      .flush(
        okEnvelope({
          period: { month: 8, year: 2026 },
          safeSpendingLimit: 350000,
          projectedInvestment: 400000,
          projectedBalance: 400000,
          confidence: 'high',
        }),
      );
    httpMock
      .expectOne((r) => r.url.endsWith('/budgets'))
      .flush(okEnvelope({ budgets: [], totalBudget: 0, remainingBudget: 0, utilization: 0 }));
    const expensesReq = httpMock.expectOne((r) => r.url.endsWith('/expenses'));
    expect(expensesReq.request.params.get('limit')).toBe('5');
    expensesReq.flush(okEnvelope({ items: [], total: 0 }));

    expect(store.summaryLoading()).toBe(false);
    expect(store.summary()?.monthlyIncome).toBe(500000);
    expect(store.safeToSpendLoading()).toBe(false);
    expect(store.safeToSpend()?.safeSpendingLimit).toBe(350000);
    expect(store.budgetsLoading()).toBe(false);
    expect(store.budgets()?.budgets).toEqual([]);
    expect(store.recentExpensesLoading()).toBe(false);
    expect(store.recentExpenses()).toEqual([]);
  });

  it('a failure in one resource (budgets) does not affect the other three', () => {
    store.refresh();

    httpMock.expectOne((r) => r.url.endsWith('/planning/projection')).flush(
      okEnvelope({
        period: { month: 8, year: 2026 },
        monthlyIncome: 500000,
        investmentTarget: 50000,
        totalSpent: 100000,
        remainingBalance: 400000,
        projectedInvestment: 400000,
        categories: [],
      }),
    );
    httpMock
      .expectOne((r) => r.url.endsWith('/planning/safe-to-spend'))
      .flush(
        okEnvelope({
          period: { month: 8, year: 2026 },
          safeSpendingLimit: 350000,
          projectedInvestment: 400000,
          projectedBalance: 400000,
          confidence: 'high',
        }),
      );
    httpMock.expectOne((r) => r.url.endsWith('/budgets')).flush(errorEnvelope, errorOptions);
    httpMock.expectOne((r) => r.url.endsWith('/expenses')).flush(okEnvelope({ items: [], total: 0 }));

    expect(store.summaryError()).toBeNull();
    expect(store.summary()).not.toBeNull();
    expect(store.safeToSpendError()).toBeNull();
    expect(store.safeToSpend()).not.toBeNull();
    expect(store.recentExpensesError()).toBeNull();

    expect(store.budgetsLoading()).toBe(false);
    expect(store.budgetsError()).toBeTruthy();
    expect(store.budgets()).toBeNull();
  });

  it('recommendations() unions the 3 eligible resources, deduplicated by type+categoryId', () => {
    store.refresh();

    const goalAtRisk: Recommendation = { type: 'GOAL_AT_RISK', severity: 'warning', title: 'Goal at risk', description: 'Below target.' };
    const budgetWarning: Recommendation = { type: 'BUDGET_WARNING', severity: 'warning', title: 'Nearing limit', description: 'Shopping at 85%.', categoryId: 'cat-1' };

    httpMock.expectOne((r) => r.url.endsWith('/planning/projection')).flush({
      success: true,
      data: {
        period: { month: 8, year: 2026 },
        monthlyIncome: 500000,
        investmentTarget: 50000,
        totalSpent: 100000,
        remainingBalance: 400000,
        projectedInvestment: 400000,
        categories: [],
      },
      recommendations: [goalAtRisk],
      warnings: [],
    });
    httpMock.expectOne((r) => r.url.endsWith('/planning/safe-to-spend')).flush(
      okEnvelope({
        period: { month: 8, year: 2026 },
        safeSpendingLimit: 350000,
        projectedInvestment: 400000,
        projectedBalance: 400000,
        confidence: 'high',
      }),
    );
    httpMock.expectOne((r) => r.url.endsWith('/budgets')).flush({
      success: true,
      data: { budgets: [], totalBudget: 0, remainingBudget: 0, utilization: 0 },
      recommendations: [budgetWarning, budgetWarning], // duplicated on purpose
      warnings: [],
    });
    httpMock.expectOne((r) => r.url.endsWith('/expenses')).flush(okEnvelope({ items: [], total: 0 }));

    expect(store.recommendations()).toEqual([goalAtRisk, budgetWarning]);
  });

  it('retryBudgets() refetches only the budgets resource', () => {
    store.refresh();
    httpMock.expectOne((r) => r.url.endsWith('/planning/projection')).flush(
      okEnvelope({
        period: { month: 8, year: 2026 },
        monthlyIncome: 500000,
        investmentTarget: 50000,
        totalSpent: 100000,
        remainingBalance: 400000,
        projectedInvestment: 400000,
        categories: [],
      }),
    );
    httpMock
      .expectOne((r) => r.url.endsWith('/planning/safe-to-spend'))
      .flush(
        okEnvelope({
          period: { month: 8, year: 2026 },
          safeSpendingLimit: 350000,
          projectedInvestment: 400000,
          projectedBalance: 400000,
          confidence: 'high',
        }),
      );
    httpMock.expectOne((r) => r.url.endsWith('/budgets')).flush(errorEnvelope, errorOptions);
    httpMock.expectOne((r) => r.url.endsWith('/expenses')).flush(okEnvelope({ items: [], total: 0 }));

    expect(store.budgetsError()).toBeTruthy();

    store.retryBudgets();
    expect(store.budgetsLoading()).toBe(true);

    httpMock
      .expectOne((r) => r.url.endsWith('/budgets'))
      .flush(okEnvelope({ budgets: [{ id: 'b1' }], totalBudget: 10000, remainingBudget: 5000, utilization: 50 }));

    expect(store.budgetsLoading()).toBe(false);
    expect(store.budgetsError()).toBeNull();
    expect(store.budgets()?.totalBudget).toBe(10000);
  });
});
