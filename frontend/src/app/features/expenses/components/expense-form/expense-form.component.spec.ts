import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ApiError, Category, Expense } from '../../../../core/models';
import { CategoriesService } from '../../../../core/services/categories.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { ExpenseStore } from '../../state/expense.store';
import { ExpenseFormComponent, ExpenseFormDialogData } from './expense-form.component';

class FakeExpenseStore {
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

describe('ExpenseFormComponent', () => {
  let fixture: ComponentFixture<ExpenseFormComponent>;
  let store: FakeExpenseStore;
  let dialogRef: jasmine.SpyObj<MatDialogRef<ExpenseFormComponent, boolean>>;
  let notification: jasmine.SpyObj<NotificationService>;

  const categories: Category[] = [{ id: 'cat-1', name: 'Food' }];
  const editableExpense: Expense = {
    id: 'exp-1',
    description: 'Coffee',
    amount: 1550,
    categoryId: 'cat-1',
    merchant: 'Starbucks',
    occurredAt: '2026-08-05T00:00:00Z',
    createdAt: '2026-08-05T00:00:00Z',
    updatedAt: '2026-08-05T00:00:00Z',
  };

  function setup(data: ExpenseFormDialogData): void {
    store = new FakeExpenseStore();
    dialogRef = jasmine.createSpyObj('MatDialogRef', ['close']);
    notification = jasmine.createSpyObj('NotificationService', ['success', 'error']);

    TestBed.configureTestingModule({
      imports: [ExpenseFormComponent],
      // mat-form-field's hint/error area uses an Angular-animations trigger
      // internally even when nothing visibly animates.
      providers: [
        provideNoopAnimations(),
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: ExpenseStore, useValue: store },
        { provide: NotificationService, useValue: notification },
        {
          provide: CategoriesService,
          useValue: { categories: signal(categories).asReadonly(), loading: signal(false).asReadonly() },
        },
      ],
    });

    fixture = TestBed.createComponent(ExpenseFormComponent);
    fixture.detectChanges();
  }

  it('create mode starts with an empty, invalid form', () => {
    setup({ mode: 'create' });

    expect(fixture.componentInstance['form'].value.description).toBe('');
    expect(fixture.componentInstance['form'].invalid).toBe(true);
  });

  it('edit mode pre-populates the form, converting cents to reais', () => {
    setup({ mode: 'edit', expense: editableExpense });

    expect(fixture.componentInstance['form'].value).toEqual(
      jasmine.objectContaining({
        description: 'Coffee',
        amount: 15.5,
        categoryId: 'cat-1',
        merchant: 'Starbucks',
        occurredAt: '2026-08-05',
      }),
    );
  });

  it('does not submit an invalid form', () => {
    setup({ mode: 'create' });

    fixture.componentInstance['submit']();

    expect(store.create).not.toHaveBeenCalled();
  });

  it('submits with amount converted from reais to integer cents', () => {
    setup({ mode: 'create' });
    fixture.componentInstance['form'].setValue({
      description: 'Lunch',
      amount: 32.5,
      categoryId: 'cat-1',
      merchant: '',
      paymentMethod: '',
      occurredAt: '2026-08-10',
      notes: '',
    });

    fixture.componentInstance['submit']();

    expect(store.create).toHaveBeenCalledWith(
      jasmine.objectContaining({ description: 'Lunch', amount: 3250, categoryId: 'cat-1' }),
    );
  });

  it('calls update() with the expense id in edit mode', () => {
    setup({ mode: 'edit', expense: editableExpense });
    fixture.componentInstance['submit']();

    expect(store.update).toHaveBeenCalledWith('exp-1', jasmine.objectContaining({ description: 'Coffee' }));
  });

  it('closes the dialog and shows a success notification once the store finishes saving without error', () => {
    setup({ mode: 'create' });
    fixture.componentInstance['form'].setValue({
      description: 'Lunch',
      amount: 10,
      categoryId: 'cat-1',
      merchant: '',
      paymentMethod: '',
      occurredAt: '2026-08-10',
      notes: '',
    });

    fixture.componentInstance['submit']();
    store.resolve(null);
    TestBed.flushEffects();

    expect(dialogRef.close).toHaveBeenCalledWith(true);
    expect(notification.success).toHaveBeenCalled();
  });

  it('maps a field-level server error onto the matching control and keeps the dialog open', () => {
    setup({ mode: 'create' });
    fixture.componentInstance['form'].setValue({
      description: 'Lunch',
      amount: 10,
      categoryId: 'cat-1',
      merchant: '',
      paymentMethod: '',
      occurredAt: '2026-08-10',
      notes: '',
    });

    fixture.componentInstance['submit']();
    store.resolve({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Description must not be empty.',
      field: 'description',
      friendlyMessage: 'Please check the information provided and try again.',
    });
    TestBed.flushEffects();

    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(fixture.componentInstance['form'].get('description')?.getError('server')).toBe(
      'Description must not be empty.',
    );
    expect(notification.error).not.toHaveBeenCalled();
  });

  it('shows a notification for a server error without a matching field', () => {
    setup({ mode: 'create' });
    fixture.componentInstance['form'].setValue({
      description: 'Lunch',
      amount: 10,
      categoryId: 'cat-1',
      merchant: '',
      paymentMethod: '',
      occurredAt: '2026-08-10',
      notes: '',
    });

    fixture.componentInstance['submit']();
    store.resolve({
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'boom',
      friendlyMessage: 'Something went wrong on our end. Please try again shortly.',
    });
    TestBed.flushEffects();

    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(notification.error).toHaveBeenCalledWith('Something went wrong on our end. Please try again shortly.');
  });

  it('cancel() closes the dialog with false', () => {
    setup({ mode: 'create' });
    fixture.componentInstance['cancel']();
    expect(dialogRef.close).toHaveBeenCalledWith(false);
  });
});
