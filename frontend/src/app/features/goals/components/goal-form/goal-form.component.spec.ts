import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ApiError, Goal } from '../../../../core/models';
import { NotificationService } from '../../../../core/services/notification.service';
import { GoalStore } from '../../state/goal.store';
import { GoalFormComponent, GoalFormDialogData } from './goal-form.component';

class FakeGoalStore {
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

describe('GoalFormComponent', () => {
  let fixture: ComponentFixture<GoalFormComponent>;
  let store: FakeGoalStore;
  let dialogRef: jasmine.SpyObj<MatDialogRef<GoalFormComponent, boolean>>;
  let notification: jasmine.SpyObj<NotificationService>;

  const editableGoal: Goal = { id: 'goal-1', type: 'vacation', targetAmount: 200000, planningMonth: 8, planningYear: 2026 };

  function setup(data: GoalFormDialogData): void {
    store = new FakeGoalStore();
    dialogRef = jasmine.createSpyObj('MatDialogRef', ['close']);
    notification = jasmine.createSpyObj('NotificationService', ['success', 'error']);

    TestBed.configureTestingModule({
      imports: [GoalFormComponent],
      providers: [
        provideNoopAnimations(),
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: GoalStore, useValue: store },
        { provide: NotificationService, useValue: notification },
      ],
    });

    fixture = TestBed.createComponent(GoalFormComponent);
    fixture.detectChanges();
  }

  it('create mode pre-fills the period from dialog data and starts invalid (no type/amount yet)', () => {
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

  it('edit mode pre-populates type/period/targetAmount, converting cents to reais', () => {
    setup({ mode: 'edit', goal: editableGoal });

    expect(fixture.componentInstance['form'].value).toEqual(
      jasmine.objectContaining({ type: 'vacation', targetAmount: 2000, planningMonth: 8, planningYear: 2026 }),
    );
  });

  it('does not submit an invalid form', () => {
    setup({ mode: 'create', period: { month: 8, year: 2026 } });

    fixture.componentInstance['submit']();

    expect(store.create).not.toHaveBeenCalled();
  });

  it('submits create with amount converted from reais to integer cents', () => {
    setup({ mode: 'create', period: { month: 8, year: 2026 } });
    fixture.componentInstance['form'].patchValue({ type: 'vacation', targetAmount: 450 });

    fixture.componentInstance['submit']();

    expect(store.create).toHaveBeenCalledWith({
      type: 'vacation',
      targetAmount: 45000,
      planningMonth: 8,
      planningYear: 2026,
    });
  });

  it('accepts a free-form type with no taxonomy', () => {
    setup({ mode: 'create', period: { month: 8, year: 2026 } });
    fixture.componentInstance['form'].patchValue({ type: 'reduce_uber_spending', targetAmount: 100 });

    fixture.componentInstance['submit']();

    expect(store.create).toHaveBeenCalledWith(jasmine.objectContaining({ type: 'reduce_uber_spending' }));
  });

  it('submits update with only targetAmount, ignoring type/period', () => {
    setup({ mode: 'edit', goal: editableGoal });
    fixture.componentInstance['form'].patchValue({ targetAmount: 3000 });

    fixture.componentInstance['submit']();

    expect(store.update).toHaveBeenCalledWith('goal-1', { targetAmount: 300000 });
  });

  it('closes the dialog and shows a success notification once the store finishes saving without error', () => {
    setup({ mode: 'create', period: { month: 8, year: 2026 } });
    fixture.componentInstance['form'].patchValue({ type: 'vacation', targetAmount: 100 });

    fixture.componentInstance['submit']();
    store.resolve(null);
    TestBed.flushEffects();

    expect(dialogRef.close).toHaveBeenCalledWith(true);
    expect(notification.success).toHaveBeenCalledWith('Goal created.');
  });

  it('maps a field-level server error (type) onto the matching control and keeps the dialog open', () => {
    setup({ mode: 'create', period: { month: 8, year: 2026 } });
    // Client-side valid (non-empty, within maxlength) so submit() actually
    // reaches the store — the server error being tested here is one the
    // client can't predict on its own.
    fixture.componentInstance['form'].patchValue({ type: 'vacation', targetAmount: 100 });

    fixture.componentInstance['submit']();
    store.resolve({
      status: 400,
      code: 'INVALID_TYPE',
      message: 'Type must not be empty.',
      field: 'type',
      friendlyMessage: 'Please check the information provided and try again.',
    });
    TestBed.flushEffects();

    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(fixture.componentInstance['form'].get('type')?.getError('server')).toBe('Type must not be empty.');
    expect(notification.error).not.toHaveBeenCalled();
  });

  it('shows a notification for GOAL_NOT_FOUND (no matching form control)', () => {
    setup({ mode: 'edit', goal: editableGoal });
    fixture.componentInstance['form'].patchValue({ targetAmount: 100 });

    fixture.componentInstance['submit']();
    store.resolve({
      status: 404,
      code: 'GOAL_NOT_FOUND',
      message: 'Goal not found.',
      field: 'goalId',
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
