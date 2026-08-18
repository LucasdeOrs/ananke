import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ApiError, Category, RecurringExpense } from '../../../../core/models';
import { CategoriesService } from '../../../../core/services/categories.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { RecurringExpenseStore } from '../../state/recurring-expense.store';
import { RecurringExpenseFormComponent, RecurringExpenseFormDialogData } from './recurring-expense-form.component';

class FakeRecurringExpenseStore {
  private readonly _saving = signal(false);
  private readonly _saveError = signal<ApiError | null>(null);
  readonly saving = this._saving.asReadonly();
  readonly saveError = this._saveError.asReadonly();

  readonly create = jasmine.createSpy('create').and.callFake(() => this._saving.set(true));
  readonly update = jasmine.createSpy('update').and.callFake(() => this._saving.set(true));

  resolve(error: ApiError | null): void {
    this._saveError.set(error);
    this._saving.set(false);
  }
}

describe('RecurringExpenseFormComponent', () => {
  let fixture: ComponentFixture<RecurringExpenseFormComponent>;
  let store: FakeRecurringExpenseStore;
  let dialogRef: jasmine.SpyObj<MatDialogRef<RecurringExpenseFormComponent, boolean>>;
  let notification: jasmine.SpyObj<NotificationService>;

  const categories: Category[] = [{ id: 'cat-1', name: 'Subscriptions' }];
  const editableItem: RecurringExpense = {
    id: 'r1',
    categoryId: 'cat-1',
    description: 'Netflix',
    amount: 4990,
    frequency: 'monthly',
    startDate: '2026-01-10T00:00:00.000Z',
    merchant: 'Netflix Inc.',
  };

  function setup(data: RecurringExpenseFormDialogData): void {
    store = new FakeRecurringExpenseStore();
    dialogRef = jasmine.createSpyObj('MatDialogRef', ['close']);
    notification = jasmine.createSpyObj('NotificationService', ['success', 'error']);

    TestBed.configureTestingModule({
      imports: [RecurringExpenseFormComponent],
      providers: [
        provideNoopAnimations(),
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: RecurringExpenseStore, useValue: store },
        { provide: NotificationService, useValue: notification },
        {
          provide: CategoriesService,
          useValue: { categories: signal(categories).asReadonly(), loading: signal(false).asReadonly() },
        },
      ],
    });

    fixture = TestBed.createComponent(RecurringExpenseFormComponent);
    fixture.detectChanges();
  }

  it('create mode starts with an empty, invalid form', () => {
    setup({ mode: 'create' });

    expect(fixture.componentInstance['form'].value.description).toBe('');
    expect(fixture.componentInstance['form'].invalid).toBe(true);
  });

  it('edit mode pre-populates the form, converting cents to reais, and exposes the read-only start date', () => {
    setup({ mode: 'edit', recurringExpense: editableItem });

    expect(fixture.componentInstance['form'].value).toEqual(
      jasmine.objectContaining({ description: 'Netflix', amount: 49.9, categoryId: 'cat-1', merchant: 'Netflix Inc.' }),
    );
    expect(fixture.componentInstance['startDateValue']).toBe('2026-01-10');
  });

  it('does not submit an invalid form', () => {
    setup({ mode: 'create' });

    fixture.componentInstance['submit']();

    expect(store.create).not.toHaveBeenCalled();
  });

  it('submits create with amount converted to cents, frequency fixed to monthly', () => {
    setup({ mode: 'create' });
    fixture.componentInstance['form'].setValue({
      description: 'Gym',
      amount: 80,
      categoryId: 'cat-1',
      merchant: '',
      startDate: '2026-02-05',
      endDate: '',
    });

    fixture.componentInstance['submit']();

    expect(store.create).toHaveBeenCalledWith(
      jasmine.objectContaining({
        description: 'Gym',
        amount: 8000,
        categoryId: 'cat-1',
        frequency: 'monthly',
        merchant: undefined,
        endDate: undefined,
      }),
    );
  });

  it('submits update with the item id, never including frequency/startDate', () => {
    setup({ mode: 'edit', recurringExpense: editableItem });
    fixture.componentInstance['form'].patchValue({ amount: 59.9 });

    fixture.componentInstance['submit']();

    expect(store.update).toHaveBeenCalledWith(
      'r1',
      jasmine.objectContaining({ amount: 5990, description: 'Netflix', categoryId: 'cat-1' }),
    );
    const [, request] = store.update.calls.mostRecent().args;
    expect(request.frequency).toBeUndefined();
    expect(request.startDate).toBeUndefined();
  });

  it('closes the dialog and shows a success notification once the store finishes saving without error', () => {
    setup({ mode: 'create' });
    fixture.componentInstance['form'].setValue({
      description: 'Gym',
      amount: 80,
      categoryId: 'cat-1',
      merchant: '',
      startDate: '2026-02-05',
      endDate: '',
    });

    fixture.componentInstance['submit']();
    store.resolve(null);
    TestBed.flushEffects();

    expect(dialogRef.close).toHaveBeenCalledWith(true);
    expect(notification.success).toHaveBeenCalledWith('Recurring expense created.');
  });

  it('maps a field-level server error onto the matching control and keeps the dialog open', () => {
    setup({ mode: 'create' });
    fixture.componentInstance['form'].setValue({
      description: 'Gym',
      amount: 80,
      categoryId: 'cat-1',
      merchant: '',
      startDate: '2026-02-05',
      endDate: '',
    });

    fixture.componentInstance['submit']();
    store.resolve({
      status: 404,
      code: 'CATEGORY_NOT_FOUND',
      message: 'The specified category does not exist.',
      field: 'categoryId',
      friendlyMessage: "We couldn't find what you were looking for.",
    });
    TestBed.flushEffects();

    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(fixture.componentInstance['form'].get('categoryId')?.getError('server')).toBe(
      'The specified category does not exist.',
    );
    expect(notification.error).not.toHaveBeenCalled();
  });

  it('shows a notification for a server error without a matching field', () => {
    setup({ mode: 'edit', recurringExpense: editableItem });

    fixture.componentInstance['submit']();
    store.resolve({
      status: 404,
      code: 'RECURRING_EXPENSE_NOT_FOUND',
      message: 'Recurring expense not found.',
      field: 'id',
      friendlyMessage: "We couldn't find what you were looking for.",
    });
    TestBed.flushEffects();

    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(notification.error).toHaveBeenCalledWith("We couldn't find what you were looking for.");
  });

  it('cancel() closes the dialog with false', () => {
    setup({ mode: 'create' });
    fixture.componentInstance['cancel']();
    expect(dialogRef.close).toHaveBeenCalledWith(false);
  });
});
