import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BudgetList } from '../../../../core/models';
import { CategoriesService } from '../../../../core/services/categories.service';
import { BudgetOverviewCardComponent } from './budget-overview-card.component';

registerLocaleData(localePt);

describe('BudgetOverviewCardComponent', () => {
  let fixture: ComponentFixture<BudgetOverviewCardComponent>;
  let httpMock: HttpTestingController;

  const budgetList: BudgetList = {
    budgets: [
      {
        id: 'b1',
        categoryId: 'cat-1',
        planningMonth: 8,
        planningYear: 2026,
        limitAmount: 100000,
        consumedAmount: 50000,
        remainingAmount: 50000,
        utilization: 50,
        status: 'within_limit',
      },
    ],
    totalBudget: 100000,
    remainingBudget: 50000,
    utilization: 50,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BudgetOverviewCardComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(BudgetOverviewCardComponent);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('shows the loading state when loading', () => {
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-loading-state')).toBeTruthy();
  });

  it('shows the error state and emits retry on click', () => {
    fixture.componentRef.setInput('error', 'Something went wrong.');
    fixture.detectChanges();

    const retrySpy = jasmine.createSpy('retry');
    fixture.componentInstance.retry.subscribe(retrySpy);

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('app-error-state button');
    button.click();

    expect(retrySpy).toHaveBeenCalled();
  });

  it('shows the empty state when there are no budgets', () => {
    fixture.componentRef.setInput('data', { budgets: [], totalBudget: 0, remainingBudget: 0, utilization: 0 });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-empty-state')).toBeTruthy();
  });

  it('renders each budget with a progress bar and falls back to categoryId when the name is unknown', () => {
    fixture.componentRef.setInput('data', budgetList);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('cat-1'); // CategoriesService not loaded → fallback to the id
    expect(text).toContain('500,00'); // consumedAmount
    expect(fixture.nativeElement.querySelector('mat-progress-bar')).toBeTruthy();
  });

  it('resolves the real category name once CategoriesService has loaded', () => {
    const categoriesService = TestBed.inject(CategoriesService);
    categoriesService.load();
    httpMock
      .expectOne((r) => r.url.endsWith('/categories'))
      .flush({ success: true, data: { categories: [{ id: 'cat-1', name: 'Food' }] }, recommendations: [], warnings: [] });

    fixture.componentRef.setInput('data', budgetList);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Food');
  });
});
