import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RecurringExpense } from '../../../../core/models';
import { RecurringExpenseListComponent } from './recurring-expense-list.component';

registerLocaleData(localePt);

describe('RecurringExpenseListComponent', () => {
  let fixture: ComponentFixture<RecurringExpenseListComponent>;

  const recurringExpenses: RecurringExpense[] = [
    {
      id: 'r1',
      categoryId: 'category-1',
      description: 'Netflix',
      amount: 4990,
      frequency: 'monthly',
      startDate: '2026-01-10T00:00:00.000Z',
    },
    {
      id: 'r2',
      categoryId: 'category-1',
      description: 'Gym',
      amount: 8000,
      frequency: 'monthly',
      startDate: '2026-02-05T00:00:00.000Z',
      endDate: '2026-12-05T00:00:00.000Z',
    },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RecurringExpenseListComponent] }).compileComponents();
    fixture = TestBed.createComponent(RecurringExpenseListComponent);
  });

  it('shows the loading state when loading and empty', () => {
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

  it('shows the empty state and emits create on click', () => {
    fixture.componentRef.setInput('recurringExpenses', []);
    fixture.detectChanges();

    const createSpy = jasmine.createSpy('create');
    fixture.componentInstance.create.subscribe(createSpy);

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('app-empty-state button');
    button.click();

    expect(createSpy).toHaveBeenCalled();
  });

  it('renders one row per item with description, formatted amount, and dates (— when no endDate)', () => {
    fixture.componentRef.setInput('recurringExpenses', recurringExpenses);
    fixture.detectChanges();

    const rows = fixture.nativeElement.querySelectorAll('.recurring-expense-list__row');
    expect(rows.length).toBe(2);
    expect(rows[0].textContent).toContain('Netflix');
    expect(rows[0].textContent).toContain('49,90');
    expect(rows[0].textContent).toContain('2026-01-10');
    expect(rows[0].textContent).toContain('—');
    expect(rows[1].textContent).toContain('Gym');
    expect(rows[1].textContent).toContain('2026-12-05');
  });

  it('emits edit with the clicked item', () => {
    fixture.componentRef.setInput('recurringExpenses', recurringExpenses);
    fixture.detectChanges();

    const editSpy = jasmine.createSpy('edit');
    fixture.componentInstance.edit.subscribe(editSpy);

    const editButton: HTMLButtonElement = fixture.nativeElement.querySelector(
      'button[aria-label="Edit recurring expense"]',
    );
    editButton.click();

    expect(editSpy).toHaveBeenCalledWith(recurringExpenses[0]);
  });

  it('emits delete with the clicked item', () => {
    fixture.componentRef.setInput('recurringExpenses', recurringExpenses);
    fixture.detectChanges();

    const deleteSpy = jasmine.createSpy('delete');
    fixture.componentInstance.delete.subscribe(deleteSpy);

    const deleteButton: HTMLButtonElement = fixture.nativeElement.querySelector(
      'button[aria-label="Delete recurring expense"]',
    );
    deleteButton.click();

    expect(deleteSpy).toHaveBeenCalledWith(recurringExpenses[0]);
  });

  it('disables the row actions for the item currently being deleted', () => {
    fixture.componentRef.setInput('recurringExpenses', recurringExpenses);
    fixture.componentRef.setInput('deletingId', 'r1');
    fixture.detectChanges();

    const buttons: NodeListOf<HTMLButtonElement> = fixture.nativeElement.querySelectorAll(
      '.recurring-expense-list__row--deleting button',
    );
    expect(buttons.length).toBe(2);
    buttons.forEach((button) => expect(button.disabled).toBe(true));
  });
});
