import { Component, effect, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ApiError, CreateGoalRequest, Goal } from '../../../../core/models';
import { NotificationService } from '../../../../core/services/notification.service';
import { GoalPeriod, GoalStore } from '../../state/goal.store';

export type GoalFormDialogData = { mode: 'create'; period: GoalPeriod } | { mode: 'edit'; goal: Goal };

// Content of the create/edit MatDialog (opened directly, no separate
// "goal-dialog" wrapper) — same structure as BudgetFormComponent. Injects
// the SAME GoalStore instance GoalsPageComponent provides, via the explicit
// `injector` passed to `dialog.open()`.
//
// Edit mode never lets type or period be edited — the backend's
// UpdateGoalDto only accepts `targetAmount` (Goal.entity.ts's only mutator
// is `updateTargetAmount()`), so those fields are shown as read-only
// context, not form controls, in that mode (same pattern as
// BudgetFormComponent's category/period).
//
// `type` is a free-form `<input matInput>`, not a dropdown — there is no
// taxonomy of goal types in this phase (approved Phase 3.3 decision).
@Component({
  selector: 'app-goal-form',
  standalone: true,
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  templateUrl: './goal-form.component.html',
  styleUrl: './goal-form.component.scss',
})
export class GoalFormComponent {
  private readonly dialogRef = inject(MatDialogRef<GoalFormComponent, boolean>);
  protected readonly data = inject<GoalFormDialogData>(MAT_DIALOG_DATA);
  protected readonly store = inject(GoalStore);
  private readonly notification = inject(NotificationService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly isEditMode = this.data.mode === 'edit';
  protected readonly saving = this.store.saving;
  protected readonly initialPeriodValue: string;

  private submitted = false;

  protected readonly form = this.fb.group({
    type: ['', [Validators.required, Validators.maxLength(50)]],
    targetAmount: this.fb.control<number | null>(null, [Validators.required, Validators.min(0.01)]),
    planningMonth: this.fb.control(1, [Validators.required, Validators.min(1), Validators.max(12)]),
    planningYear: this.fb.control(2000, [Validators.required, Validators.min(1)]),
  });

  constructor() {
    if (this.data.mode === 'edit') {
      const goal = this.data.goal;
      this.form.patchValue({
        type: goal.type,
        targetAmount: goal.targetAmount / 100,
        planningMonth: goal.planningMonth,
        planningYear: goal.planningYear,
      });
    } else {
      this.form.patchValue({ planningMonth: this.data.period.month, planningYear: this.data.period.year });
    }

    const month = this.form.controls.planningMonth.value;
    const year = this.form.controls.planningYear.value;
    this.initialPeriodValue = `${year}-${String(month).padStart(2, '0')}`;

    // Reacts to the shared store's saving/saveError once *this* dialog
    // triggered a submit — same edge-detection as every other form dialog.
    effect(() => {
      const saving = this.store.saving();
      const error = this.store.saveError();
      if (!this.submitted || saving) {
        return;
      }
      this.submitted = false;
      if (error) {
        this.applyServerError(error);
      } else {
        this.notification.success(this.isEditMode ? 'Goal updated.' : 'Goal created.');
        this.dialogRef.close(true);
      }
    });
  }

  protected onPeriodChange(periodInputValue: string): void {
    if (!periodInputValue) {
      return;
    }
    const [year, month] = periodInputValue.split('-').map(Number);
    this.form.patchValue({ planningMonth: month, planningYear: year });
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    this.submitted = true;

    if (this.data.mode === 'edit') {
      this.store.update(this.data.goal.id, { targetAmount: Math.round(value.targetAmount! * 100) });
    } else {
      const request: CreateGoalRequest = {
        type: value.type,
        targetAmount: Math.round(value.targetAmount! * 100),
        planningMonth: value.planningMonth,
        planningYear: value.planningYear,
      };
      this.store.create(request);
    }
  }

  protected cancel(): void {
    this.dialogRef.close(false);
  }

  private applyServerError(error: ApiError): void {
    if (error.field && this.form.contains(error.field)) {
      this.form.get(error.field)?.setErrors({ server: error.message });
    } else {
      this.notification.error(error.friendlyMessage);
    }
  }
}
