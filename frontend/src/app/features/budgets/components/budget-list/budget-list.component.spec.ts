import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Budget } from '../../../../core/models';
import { CategoriesService } from '../../../../core/services/categories.service';
import { BudgetListComponent } from './budget-list.component';

registerLocaleData(localePt);

describe('BudgetListComponent', () => {
  let fixture: ComponentFixture<BudgetListComponent>;

  const categoriesServiceStub = {
    categories: signal([{ id: 'cat-1', name: 'Food' }]).asReadonly(),
    nameFor: (id: string) => (id === 'cat-1' ? 'Food' : id),
  };

  const budgets: Budget[] = [
    {
      id: 'b1',
      categoryId: 'cat-1',
      planningMonth: 8,
      planningYear: 2026,
      limitAmount: 50000,
      consumedAmount: 32000,
      remainingAmount: 18000,
      utilization: 64,
      status: 'within_limit',
    },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BudgetListComponent],
      providers: [{ provide: CategoriesService, useValue: categoriesServiceStub }],
    }).compileComponents();

    fixture = TestBed.createComponent(BudgetListComponent);
  });

  it('shows the loading state on the initial load (no items yet)', () => {
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-loading-state')).toBeTruthy();
  });

  it('shows the error state and emits retry on click', () => {
    fixture.componentRef.setInput('error', 'Something went wrong.');
    fixture.detectChanges();

    const retrySpy = jasmine.createSpy('retry');
    fixture.componentInstance.retry.subscribe(retrySpy);

    (fixture.nativeElement.querySelector('app-error-state button') as HTMLButtonElement).click();
    expect(retrySpy).toHaveBeenCalled();
  });

  it('shows the empty state and emits create on its action', () => {
    fixture.componentRef.setInput('budgets', []);
    fixture.detectChanges();

    const createSpy = jasmine.createSpy('create');
    fixture.componentInstance.create.subscribe(createSpy);

    const emptyState = fixture.nativeElement.querySelector('app-empty-state');
    expect(emptyState).toBeTruthy();
    (emptyState.querySelector('button') as HTMLButtonElement).click();
    expect(createSpy).toHaveBeenCalled();
  });

  it('renders category, progress, consumed/limit/remaining for each budget', () => {
    fixture.componentRef.setInput('budgets', budgets);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Food');
    expect(text).toContain('320,00');
    expect(text).toContain('500,00');
    expect(text).toContain('180,00');
    expect(text).toContain('64%');
    expect(fixture.nativeElement.querySelector('mat-progress-bar')).toBeTruthy();
  });

  it('emits edit with the correct budget', () => {
    fixture.componentRef.setInput('budgets', budgets);
    fixture.detectChanges();

    const editSpy = jasmine.createSpy('edit');
    fixture.componentInstance.edit.subscribe(editSpy);

    (fixture.nativeElement.querySelector('button[aria-label="Edit budget"]') as HTMLButtonElement).click();

    expect(editSpy).toHaveBeenCalledWith(budgets[0]);
  });

  it('never renders a delete action', () => {
    fixture.componentRef.setInput('budgets', budgets);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('button[aria-label="Delete budget"]')).toBeFalsy();
  });
});
