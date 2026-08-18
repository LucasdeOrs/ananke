import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { errorInterceptor } from '../../../core/interceptors/error.interceptor';
import { CategoriesService } from '../../../core/services/categories.service';
import { NotificationService } from '../../../core/services/notification.service';
import { SimulationsPageComponent } from './simulations-page.component';

registerLocaleData(localePt);

describe('SimulationsPageComponent', () => {
  let fixture: ComponentFixture<SimulationsPageComponent>;
  let httpMock: HttpTestingController;
  let notification: jasmine.SpyObj<NotificationService>;
  let categoriesServiceLoad: jasmine.Spy;

  const okEnvelope = (data: unknown) => ({ success: true, data, recommendations: [], warnings: [] });
  const result = {
    amount: 25000,
    affordable: true,
    before: { totalSpent: 20000, remainingBalance: 480000, projectedInvestment: 480000, safeSpendingLimit: 380000 },
    after: { totalSpent: 45000, remainingBalance: 455000, projectedInvestment: 455000, safeSpendingLimit: 355000 },
    projectedBudget: null,
    projectedInvestment: 455000,
    projectedGoals: {
      investmentTarget: 100000,
      projectedInvestmentBefore: 480000,
      projectedInvestmentAfter: 455000,
      goalShortfall: 0,
      goalPreserved: true,
    },
    financialImpact: { balanceChange: -25000, investmentChange: -25000, budgetUtilizationChange: null },
  };

  beforeEach(async () => {
    notification = jasmine.createSpyObj('NotificationService', ['success', 'error']);
    categoriesServiceLoad = jasmine.createSpy('load');

    await TestBed.configureTestingModule({
      imports: [SimulationsPageComponent],
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        { provide: NotificationService, useValue: notification },
        {
          provide: CategoriesService,
          useValue: {
            categories: signal([{ id: 'cat-1', name: 'Shopping' }]).asReadonly(),
            loading: signal(false).asReadonly(),
            load: categoriesServiceLoad,
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SimulationsPageComponent);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function submitForm(amount = 250): void {
    const amountInput: HTMLInputElement = fixture.nativeElement.querySelector('input[type="number"]');
    amountInput.value = String(amount);
    amountInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const submitButton: HTMLButtonElement = fixture.nativeElement.querySelector('button[type="submit"]');
    submitButton.click();
    fixture.detectChanges();
  }

  it('loads categories on init and makes no /simulations call until the user submits', () => {
    fixture.detectChanges();

    expect(categoriesServiceLoad).toHaveBeenCalled();
    httpMock.expectNone((r) => r.url.endsWith('/simulations'));
  });

  it('POSTs the converted request on submit', () => {
    fixture.detectChanges();
    submitForm(250);

    const req = httpMock.expectOne((r) => r.method === 'POST' && r.url.endsWith('/simulations'));
    expect(req.request.body).toEqual({ amount: 25000, description: undefined, categoryId: undefined });
    req.flush(okEnvelope(result));
  });

  it('shows the loading state while the request is in flight, then the result', () => {
    fixture.detectChanges();
    submitForm();

    expect(fixture.nativeElement.querySelector('app-loading-state')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('app-simulation-result')).toBeFalsy();

    httpMock.expectOne((r) => r.url.endsWith('/simulations')).flush(okEnvelope(result));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-loading-state')).toBeFalsy();
    expect(fixture.nativeElement.querySelector('app-simulation-result')).toBeTruthy();
  });

  it('fieldless error: shows a notification, never renders a result', () => {
    fixture.detectChanges();
    submitForm();

    httpMock
      .expectOne((r) => r.url.endsWith('/simulations'))
      .flush(
        { success: false, errors: [{ code: 'VALIDATION_ERROR', message: 'amount must be positive' }] },
        { status: 400, statusText: 'Bad Request' },
      );
    fixture.detectChanges();

    expect(notification.error).toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('app-simulation-result')).toBeFalsy();
  });

  it('field error (categoryId): no notification toast — handled inline by the form', () => {
    fixture.detectChanges();
    submitForm();

    httpMock
      .expectOne((r) => r.url.endsWith('/simulations'))
      .flush(
        {
          success: false,
          errors: [{ code: 'CATEGORY_NOT_FOUND', message: 'boom', field: 'categoryId' }],
        },
        { status: 404, statusText: 'Not Found' },
      );
    fixture.detectChanges();

    expect(notification.error).not.toHaveBeenCalled();
  });

  it('does not render recommendations when the simulation result carries none', () => {
    fixture.detectChanges();
    submitForm();
    httpMock.expectOne((r) => r.url.endsWith('/simulations')).flush(okEnvelope(result));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-recommendation-list')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.recommendation-list')).toBeFalsy();
  });

  it('renders the recommendations contextual to the simulation result', () => {
    fixture.detectChanges();
    submitForm();
    httpMock.expectOne((r) => r.url.endsWith('/simulations')).flush({
      success: true,
      data: result,
      recommendations: [
        { type: 'SAFE_TO_SPEND', severity: 'info', title: 'On track', description: 'No issues detected for this purchase.' },
      ],
      warnings: [],
    });
    fixture.detectChanges();

    const items = fixture.nativeElement.querySelectorAll('.recommendation-list__item');
    expect(items.length).toBe(1);
    expect(items[0].textContent).toContain('On track');
  });

  it('resetting the simulation also clears its recommendations', () => {
    fixture.detectChanges();
    submitForm();
    httpMock.expectOne((r) => r.url.endsWith('/simulations')).flush({
      success: true,
      data: result,
      recommendations: [{ type: 'SAFE_TO_SPEND', severity: 'info', title: 'On track', description: 'No issues.' }],
      warnings: [],
    });
    fixture.detectChanges();
    expect(fixture.componentInstance['store'].recommendations().length).toBe(1);

    const resetButton = Array.from(fixture.nativeElement.querySelectorAll('button')).find((btn) =>
      (btn as HTMLButtonElement).textContent?.includes('New simulation'),
    ) as HTMLButtonElement;
    resetButton.click();
    fixture.detectChanges();

    expect(fixture.componentInstance['store'].recommendations()).toEqual([]);
  });

  it('"New simulation" clears the result with no HTTP call', () => {
    fixture.detectChanges();
    submitForm();
    httpMock.expectOne((r) => r.url.endsWith('/simulations')).flush(okEnvelope(result));
    fixture.detectChanges();

    const resetButton = Array.from(fixture.nativeElement.querySelectorAll('button')).find((btn) =>
      (btn as HTMLButtonElement).textContent?.includes('New simulation'),
    ) as HTMLButtonElement;
    resetButton.click();
    fixture.detectChanges();

    expect(fixture.componentInstance['store'].result()).toBeNull();
    expect(fixture.nativeElement.querySelector('app-simulation-result')).toBeFalsy();
    httpMock.expectNone((r) => r.url.endsWith('/simulations'));
  });

  it('a new simulation replaces the previous result, not accumulates it', () => {
    fixture.detectChanges();
    submitForm();
    httpMock.expectOne((r) => r.url.endsWith('/simulations')).flush(okEnvelope(result));
    fixture.detectChanges();

    submitForm(50);
    const secondResult = { ...result, amount: 5000 };
    httpMock.expectOne((r) => r.url.endsWith('/simulations')).flush(okEnvelope(secondResult));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('app-simulation-result').length).toBe(1);
    expect(fixture.componentInstance['store'].result()).toEqual(secondResult);
  });
});
