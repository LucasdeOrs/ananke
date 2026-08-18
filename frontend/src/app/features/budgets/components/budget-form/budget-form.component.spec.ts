import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ApiError, Budget, Category } from '../../../../core/models';
import { CategoriesService } from '../../../../core/services/categories.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { BudgetStore } from '../../state/budget.store';
import { BudgetFormComponent, BudgetFormDialogData } from './budget-form.component';

class FakeBudgetStore {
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

describe('BudgetFormComponent', () => {
  let fixture: ComponentFixture<BudgetFormComponent>;
  let store: FakeBudgetStore;
  let dialogRef: jasmine.SpyObj<MatDialogRef<BudgetFormComponent, boolean>>;
  let notification: jasmine.SpyObj<NotificationService>;

  const categories: Category[] = [{ id: 'cat-1', name: 'Food' }];
  const editableBudget: Budget = {
    id: 'b1',
    categoryId: 'cat-1',
    planningMonth: 8,
    planningYear: 2026,
    limitAmount: 50000,
    consumedAmount: 32000,
    remainingAmount: 18000,
    utilization: 64,
    status: 'within_limit',
  };

  function setup(data: BudgetFormDialogData): void {
    store = new FakeBudgetStore();
    dialogRef = jasmine.createSpyObj('MatDialogRef', ['close']);
    notification = jasmine.createSpyObj('NotificationService', ['success', 'error']);

    TestBed.configureTestingModule({
      imports: [BudgetFormComponent],
      providers: [
        provideNoopAnimations(),
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: BudgetStore, useValue: store },
        { provide: NotificationService, useValue: notification },
        {
          provide: CategoriesService,
          useValue: {
            categories: signal(categories).asReadonly(),
            loading: signal(false).asReadonly(),
            nameFor: (id: string) => categories.find((c) => c.id === id)?.name ?? id,
          },
        },
      ],
    });

    fixture = TestBed.createComponent(BudgetFormComponent);
    fixture.detectChanges();
  }

  it('create mode pre-fills the period from dialog data and starts invalid (no category/limit yet)', () => {
    setup({ mode: 'create', period: { month: 8, year: 2026 } });

    expect(fixture.componentInstance['form'].value.planningMonth).toBe(8);
    expect(fixture.componentInstance['form'].value.planningYear).toBe(2026);
    expect(fixture.componentInstance['form'].invalid).toBe(true);
  });

  it('create mode allows changing the period via onPeriodChange', () => {
    setup({ mode: 'create', period: { month: 8, year: 2026 } });

    fixture.componentInstance['onPeriodChange']('2026-09');

    expect(fixture.componentInstance['form'].value.planningMonth).toBe(9);
    expect(fixture.componentInstance['form'].value.planningYear).toBe(2026);
  });

  it('edit mode pre-populates category/period/limit, converting cents to reais', () => {
    setup({ mode: 'edit', budget: editableBudget });

    expect(fixture.componentInstance['form'].value).toEqual(
      jasmine.objectContaining({ categoryId: 'cat-1', limitAmount: 500, planningMonth: 8, planningYear: 2026 }),
    );
  });

  it('does not submit an invalid form', () => {
    setup({ mode: 'create', period: { month: 8, year: 2026 } });

    fixture.componentInstance['submit']();

    expect(store.create).not.toHaveBeenCalled();
  });

  it('submits create with amount converted from reais to integer cents', () => {
    setup({ mode: 'create', period: { month: 8, year: 2026 } });
    fixture.componentInstance['form'].patchValue({ categoryId: 'cat-1', limitAmount: 450 });

    fixture.componentInstance['submit']();

    expect(store.create).toHaveBeenCalledWith({
      categoryId: 'cat-1',
      limitAmount: 45000,
      planningMonth: 8,
      planningYear: 2026,
    });
  });

  it('submits update with only limitAmount, ignoring category/period', () => {
    setup({ mode: 'edit', budget: editableBudget });
    fixture.componentInstance['form'].patchValue({ limitAmount: 600 });

    fixture.componentInstance['submit']();

    expect(store.update).toHaveBeenCalledWith('b1', { limitAmount: 60000 });
  });

  it('closes the dialog and shows a success notification once the store finishes saving without error', () => {
    setup({ mode: 'create', period: { month: 8, year: 2026 } });
    fixture.componentInstance['form'].patchValue({ categoryId: 'cat-1', limitAmount: 100 });

    fixture.componentInstance['submit']();
    store.resolve(null);
    TestBed.flushEffects();

    expect(dialogRef.close).toHaveBeenCalledWith(true);
    expect(notification.success).toHaveBeenCalledWith('Budget created.');
  });

  it('maps BUDGET_ALREADY_EXISTS onto the categoryId control and keeps the dialog open', () => {
    setup({ mode: 'create', period: { month: 8, year: 2026 } });
    fixture.componentInstance['form'].patchValue({ categoryId: 'cat-1', limitAmount: 100 });

    fixture.componentInstance['submit']();
    store.resolve({
      status: 409,
      code: 'BUDGET_ALREADY_EXISTS',
      message: 'A budget already exists for this category and planning period.',
      field: 'categoryId',
      friendlyMessage: 'This conflicts with something that already exists.',
    });
    TestBed.flushEffects();

    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(fixture.componentInstance['form'].get('categoryId')?.getError('server')).toBe(
      'A budget already exists for this category and planning period.',
    );
    expect(notification.error).not.toHaveBeenCalled();
  });

  it('maps CATEGORY_NOT_FOUND onto the categoryId control', () => {
    setup({ mode: 'create', period: { month: 8, year: 2026 } });
    fixture.componentInstance['form'].patchValue({ categoryId: 'cat-1', limitAmount: 100 });

    fixture.componentInstance['submit']();
    store.resolve({
      status: 404,
      code: 'CATEGORY_NOT_FOUND',
      message: 'The specified category does not exist.',
      field: 'categoryId',
      friendlyMessage: "We couldn't find what you were looking for.",
    });
    TestBed.flushEffects();

    expect(fixture.componentInstance['form'].get('categoryId')?.getError('server')).toBe(
      'The specified category does not exist.',
    );
  });

  it('shows a notification for BUDGET_NOT_FOUND (no matching form control)', () => {
    setup({ mode: 'edit', budget: editableBudget });
    fixture.componentInstance['form'].patchValue({ limitAmount: 100 });

    fixture.componentInstance['submit']();
    store.resolve({
      status: 404,
      code: 'BUDGET_NOT_FOUND',
      message: 'Budget not found.',
      field: 'budgetId',
      friendlyMessage: "We couldn't find what you were looking for.",
    });
    TestBed.flushEffects();

    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(notification.error).toHaveBeenCalledWith("We couldn't find what you were looking for.");
  });

  it('cancel() closes the dialog with false', () => {
    setup({ mode: 'create', period: { month: 8, year: 2026 } });
    fixture.componentInstance['cancel']();
    expect(dialogRef.close).toHaveBeenCalledWith(false);
  });
});
