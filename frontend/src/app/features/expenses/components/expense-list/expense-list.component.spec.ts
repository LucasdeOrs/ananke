import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Expense } from '../../../../core/models';
import { CategoriesService } from '../../../../core/services/categories.service';
import { ExpenseListComponent } from './expense-list.component';

registerLocaleData(localePt);

describe('ExpenseListComponent', () => {
  let fixture: ComponentFixture<ExpenseListComponent>;

  const categoriesServiceStub = {
    categories: signal([{ id: 'cat-1', name: 'Food' }]).asReadonly(),
    nameFor: (id: string) => (id === 'cat-1' ? 'Food' : id),
  };

  const items: Expense[] = [
    {
      id: 'exp-1',
      description: 'Coffee',
      amount: 1500,
      categoryId: 'cat-1',
      merchant: 'Starbucks',
      occurredAt: '2026-08-05T00:00:00Z',
      createdAt: '2026-08-05T00:00:00Z',
      updatedAt: '2026-08-05T00:00:00Z',
    },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ExpenseListComponent],
      providers: [{ provide: CategoriesService, useValue: categoriesServiceStub }],
    }).compileComponents();

    fixture = TestBed.createComponent(ExpenseListComponent);
  });

  it('shows LoadingState on the initial load (no items yet)', () => {
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-loading-state')).toBeTruthy();
  });

  it('shows ErrorState and emits retry on click', () => {
    fixture.componentRef.setInput('error', 'Something went wrong.');
    fixture.detectChanges();

    const retrySpy = jasmine.createSpy('retry');
    fixture.componentInstance.retry.subscribe(retrySpy);

    (fixture.nativeElement.querySelector('app-error-state button') as HTMLButtonElement).click();
    expect(retrySpy).toHaveBeenCalled();
  });

  it('shows EmptyState with a "Clear filters" action when there are no items', () => {
    fixture.componentRef.setInput('expenses', []);
    fixture.detectChanges();

    const clearSpy = jasmine.createSpy('clearFilters');
    fixture.componentInstance.clearFilters.subscribe(clearSpy);

    const emptyState = fixture.nativeElement.querySelector('app-empty-state');
    expect(emptyState).toBeTruthy();
    (emptyState.querySelector('button') as HTMLButtonElement).click();
    expect(clearSpy).toHaveBeenCalled();
  });

  it('renders each expense with description, merchant, category, amount and date', () => {
    fixture.componentRef.setInput('expenses', items);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Coffee');
    expect(text).toContain('Starbucks');
    expect(text).toContain('Food');
    expect(text).toContain('15,00');
    expect(text).toContain('05/08/2026');
  });

  it('emits edit/delete with the correct item', () => {
    fixture.componentRef.setInput('expenses', items);
    fixture.detectChanges();

    const editSpy = jasmine.createSpy('edit');
    const deleteSpy = jasmine.createSpy('delete');
    fixture.componentInstance.edit.subscribe(editSpy);
    fixture.componentInstance.delete.subscribe(deleteSpy);

    const buttons = fixture.nativeElement.querySelectorAll('.expense-list__cell--actions button');
    (buttons[0] as HTMLButtonElement).click();
    (buttons[1] as HTMLButtonElement).click();

    expect(editSpy).toHaveBeenCalledWith(items[0]);
    expect(deleteSpy).toHaveBeenCalledWith(items[0]);
  });

  it('disables row actions while that row is deleting', () => {
    fixture.componentRef.setInput('expenses', items);
    fixture.componentRef.setInput('deletingId', 'exp-1');
    fixture.detectChanges();

    const buttons: NodeListOf<HTMLButtonElement> = fixture.nativeElement.querySelectorAll(
      '.expense-list__cell--actions button',
    );
    expect(buttons[0].disabled).toBe(true);
    expect(buttons[1].disabled).toBe(true);
  });

  it('shows "Load more" only when hasMore() is true, and emits loadMore on click', () => {
    fixture.componentRef.setInput('expenses', items);
    fixture.componentRef.setInput('hasMore', false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.expense-list__load-more')).toBeFalsy();

    fixture.componentRef.setInput('hasMore', true);
    fixture.detectChanges();

    const loadMoreSpy = jasmine.createSpy('loadMore');
    fixture.componentInstance.loadMore.subscribe(loadMoreSpy);
    (fixture.nativeElement.querySelector('.expense-list__load-more button') as HTMLButtonElement).click();
    expect(loadMoreSpy).toHaveBeenCalled();
  });
});
