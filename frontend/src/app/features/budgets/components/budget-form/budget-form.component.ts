import { Component, effect, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ApiError, Budget, CreateBudgetRequest } from '../../../../core/models';
import { CategoriesService } from '../../../../core/services/categories.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { BudgetPeriod, BudgetStore } from '../../state/budget.store';

export type BudgetFormDialogData = { mode: 'create'; period: BudgetPeriod } | { mode: 'edit'; budget: Budget };

// Content of the create/edit MatDialog (opened directly, like
// ExpenseFormComponent/ConfirmDialogComponent — no separate
// "budget-dialog" wrapper). Injects the SAME BudgetStore instance
// BudgetsPageComponent provides, via the explicit `injector` passed to
// `dialog.open()` (MatDialog does not inherit the opener's injector by
// default — same finding as Phase 2.3).
//
// Edit mode never lets category or period be edited — the backend's
// UpdateBudgetDto only accepts `limitAmount` (Budget.entity.ts's only
// mutator is `updateLimit()`), so those two fields are shown as read-only
// context, not form controls, in that mode.
//
// Category field is `<select matNativeControl>`, not `<mat-select>` —
// same reasoning as Expenses (Phase 2.3 bundle bisection found
// MatSelectModule's CDK Overlay was the dominant avoidable bundle cost).
@Component({
  selector: 'app-budget-form',
  standalone: true,
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  templateUrl: './budget-form.component.html',
  styleUrl: './budget-form.component.scss',
})
export class BudgetFormComponent {
  private readonly dialogRef = inject(MatDialogRef<BudgetFormComponent, boolean>);
  protected readonly data = inject<BudgetFormDialogData>(MAT_DIALOG_DATA);
  protected readonly store = inject(BudgetStore);
  protected readonly categoriesService = inject(CategoriesService);
  private readonly notification = inject(NotificationService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly isEditMode = this.data.mode === 'edit';
  protected readonly saving = this.store.saving;
  protected readonly initialPeriodValue: string;

  private submitted = false;

  protected readonly form = this.fb.group({
    categoryId: ['', Validators.required],
    limitAmount: this.fb.control<number | null>(null, [Validators.required, Validators.min(0.01)]),
    planningMonth: this.fb.control(1, [Validators.required, Validators.min(1), Validators.max(12)]),
    planningYear: this.fb.control(2000, [Validators.required, Validators.min(1)]),
  });

  constructor() {
    if (this.data.mode === 'edit') {
      const budget = this.data.budget;
      this.form.patchValue({
        categoryId: budget.categoryId,
        limitAmount: budget.limitAmount / 100,
        planningMonth: budget.planningMonth,
        planningYear: budget.planningYear,
      });
    } else {
      this.form.patchValue({ planningMonth: this.data.period.month, planningYear: this.data.period.year });
    }

    const month = this.form.controls.planningMonth.value;
    const year = this.form.controls.planningYear.value;
    this.initialPeriodValue = `${year}-${String(month).padStart(2, '0')}`;

    // Reacts to the shared store's saving/saveError once *this* dialog
    // triggered a submit — mirrors ExpenseFormComponent's edge-detection.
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
        this.notification.success(this.isEditMode ? 'Budget updated.' : 'Budget created.');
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
      this.store.update(this.data.budget.id, { limitAmount: Math.round(value.limitAmount! * 100) });
    } else {
      const request: CreateBudgetRequest = {
        categoryId: value.categoryId,
        limitAmount: Math.round(value.limitAmount! * 100),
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
