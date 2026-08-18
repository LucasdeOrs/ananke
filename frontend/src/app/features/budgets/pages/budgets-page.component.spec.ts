import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { errorInterceptor } from '../../../core/interceptors/error.interceptor';
import { CategoriesService } from '../../../core/services/categories.service';
import { BudgetFormComponent } from '../components/budget-form/budget-form.component';
import { BudgetsPageComponent } from './budgets-page.component';

registerLocaleData(localePt);

describe('BudgetsPageComponent', () => {
  let fixture: ComponentFixture<BudgetsPageComponent>;
  let httpMock: HttpTestingController;
  let dialogSpy: jasmine.SpyObj<MatDialog>;

  const okEnvelope = (data: unknown) => ({ success: true, data, recommendations: [], warnings: [] });
  const budget = { id: 'b1', categoryId: 'cat-1', planningMonth: 8, planningYear: 2026 };

  function dialogRefReturning(result: boolean | undefined): MatDialogRef<unknown, boolean> {
    return { afterClosed: () => of(result) } as unknown as MatDialogRef<unknown, boolean>;
  }

  beforeEach(async () => {
    dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);

    await TestBed.configureTestingModule({
      imports: [BudgetsPageComponent],
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        { provide: MatDialog, useValue: dialogSpy },
        {
          provide: CategoriesService,
          useValue: {
            categories: signal([{ id: 'cat-1', name: 'Food' }]).asReadonly(),
            loading: signal(false).asReadonly(),
            load: jasmine.createSpy('load'),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BudgetsPageComponent);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('loads the current period on init and loads categories', () => {
    const now = new Date();
    fixture.detectChanges();

    const req = httpMock.expectOne((r) => r.url.endsWith('/budgets'));
    expect(req.request.params.get('month')).toBe(String(now.getMonth() + 1));
    expect(req.request.params.get('year')).toBe(String(now.getFullYear()));
    req.flush(okEnvelope({ budgets: [], totalBudget: 0, remainingBudget: 0, utilization: 0 }));

    const categoriesService = TestBed.inject(CategoriesService) as unknown as { load: jasmine.Spy };
    expect(categoriesService.load).toHaveBeenCalled();
  });

  it('changing the period reloads with the new month/year', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/budgets')).flush(okEnvelope({ budgets: [], totalBudget: 0, remainingBudget: 0, utilization: 0 }));

    fixture.componentInstance['onPeriodChange']('2027-02');

    const req = httpMock.expectOne((r) => r.url.endsWith('/budgets'));
    expect(req.request.params.get('month')).toBe('2');
    expect(req.request.params.get('year')).toBe('2027');
    req.flush(okEnvelope({ budgets: [], totalBudget: 0, remainingBudget: 0, utilization: 0 }));
  });

  it('renders the aggregate summary exactly as returned by GET /budgets', () => {
    fixture.detectChanges();
    httpMock
      .expectOne((r) => r.url.endsWith('/budgets'))
      .flush(okEnvelope({ budgets: [], totalBudget: 120000, remainingBudget: 45000, utilization: 62.5 }));
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('1.200,00');
    expect(text).toContain('450,00');
    expect(text).toContain('62.5%');
  });

  it('does not render the recommendations card when /budgets returns none', () => {
    fixture.detectChanges();
    httpMock
      .expectOne((r) => r.url.endsWith('/budgets'))
      .flush(okEnvelope({ budgets: [], totalBudget: 0, remainingBudget: 0, utilization: 0 }));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-recommendation-list')).toBeFalsy();
  });

  it('renders the recommendations returned directly by /budgets', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/budgets')).flush({
      success: true,
      data: { budgets: [], totalBudget: 0, remainingBudget: 0, utilization: 0 },
      recommendations: [
        { type: 'BUDGET_EXCEEDED', severity: 'critical', title: 'Over budget', description: 'Food exceeded its limit.', categoryId: 'cat-1' },
      ],
      warnings: [],
    });
    fixture.detectChanges();

    const items = fixture.nativeElement.querySelectorAll('.recommendation-list__item');
    expect(items.length).toBe(1);
    expect(items[0].textContent).toContain('Over budget');
  });

  it('"New budget" opens BudgetFormComponent in create mode with the currently selected period', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/budgets')).flush(okEnvelope({ budgets: [], totalBudget: 0, remainingBudget: 0, utilization: 0 }));
    dialogSpy.open.and.returnValue(dialogRefReturning(undefined));
    const now = new Date();

    fixture.componentInstance['openCreateDialog']();

    expect(dialogSpy.open).toHaveBeenCalledWith(
      BudgetFormComponent,
      jasmine.objectContaining({
        data: { mode: 'create', period: { month: now.getMonth() + 1, year: now.getFullYear() } },
      }),
    );
  });

  it('editing a budget opens BudgetFormComponent in edit mode with that budget', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/budgets')).flush(okEnvelope({ budgets: [budget], totalBudget: 0, remainingBudget: 0, utilization: 0 }));
    dialogSpy.open.and.returnValue(dialogRefReturning(undefined));

    fixture.componentInstance['onEdit'](budget as never);

    expect(dialogSpy.open).toHaveBeenCalledWith(
      BudgetFormComponent,
      jasmine.objectContaining({ data: { mode: 'edit', budget } }),
    );
  });

  it('retry from the list refetches the currently selected period', () => {
    fixture.detectChanges();
    httpMock
      .expectOne((r) => r.url.endsWith('/budgets'))
      .flush({ success: false, errors: [{ code: 'INTERNAL_ERROR', message: 'boom' }] }, { status: 500, statusText: 'Internal Server Error' });

    fixture.componentInstance['store'].refresh();

    const req = httpMock.expectOne((r) => r.url.endsWith('/budgets'));
    expect(req.request.method).toBe('GET');
    req.flush(okEnvelope({ budgets: [], totalBudget: 0, remainingBudget: 0, utilization: 0 }));
  });
});
