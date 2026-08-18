import { Component, effect, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ApiError, CreateRecurringExpenseRequest, RecurringExpense } from '../../../../core/models';
import { CategoriesService } from '../../../../core/services/categories.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { RecurringExpenseStore } from '../../state/recurring-expense.store';

export type RecurringExpenseFormDialogData =
  | { mode: 'create' }
  | { mode: 'edit'; recurringExpense: RecurringExpense };

// Content of the create/edit MatDialog, same structure as ExpenseFormComponent
// and GoalFormComponent. Injects the SAME RecurringExpenseStore instance
// RecurringExpensesPageComponent provides, via the explicit `injector`
// passed to `dialog.open()`.
//
// No frequency selector — "monthly" is the only supported value in this
// phase (approved Phase 3.4 decision), shown as read-only context instead of
// a single-option dropdown. startDate is also read-only context in edit mode
// (RecurringExpense.entity.ts has no updateStartDate mutator — immutable
// after creation); category stays a normal editable field, same as
// ExpenseFormComponent's.
@Component({
  selector: 'app-recurring-expense-form',
  standalone: true,
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  templateUrl: './recurring-expense-form.component.html',
  styleUrl: './recurring-expense-form.component.scss',
})
export class RecurringExpenseFormComponent {
  private readonly dialogRef = inject(MatDialogRef<RecurringExpenseFormComponent, boolean>);
  protected readonly data = inject<RecurringExpenseFormDialogData>(MAT_DIALOG_DATA);
  protected readonly store = inject(RecurringExpenseStore);
  protected readonly categoriesService = inject(CategoriesService);
  private readonly notification = inject(NotificationService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly isEditMode = this.data.mode === 'edit';
  protected readonly saving = this.store.saving;
  protected readonly startDateValue: string;

  private submitted = false;

  protected readonly form = this.fb.group({
    description: ['', [Validators.required, Validators.maxLength(255)]],
    amount: this.fb.control<number | null>(null, [Validators.required, Validators.min(0.01)]),
    categoryId: ['', Validators.required],
    merchant: ['', Validators.maxLength(255)],
    startDate: ['', Validators.required],
    endDate: [''],
  });

  constructor() {
    if (this.data.mode === 'edit') {
      const recurringExpense = this.data.recurringExpense;
      this.form.patchValue({
        description: recurringExpense.description,
        amount: recurringExpense.amount / 100,
        categoryId: recurringExpense.categoryId,
        merchant: recurringExpense.merchant ?? '',
        startDate: recurringExpense.startDate.slice(0, 10),
        endDate: recurringExpense.endDate?.slice(0, 10) ?? '',
      });
      this.startDateValue = recurringExpense.startDate.slice(0, 10);
    } else {
      this.startDateValue = '';
    }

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
        this.notification.success(this.isEditMode ? 'Recurring expense updated.' : 'Recurring expense created.');
        this.dialogRef.close(true);
      }
    });
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    this.submitted = true;

    if (this.data.mode === 'edit') {
      this.store.update(this.data.recurringExpense.id, {
        description: value.description,
        amount: Math.round(value.amount! * 100),
        categoryId: value.categoryId,
        merchant: value.merchant || undefined,
        endDate: value.endDate ? new Date(value.endDate).toISOString() : undefined,
      });
    } else {
      const request: CreateRecurringExpenseRequest = {
        description: value.description,
        amount: Math.round(value.amount! * 100),
        categoryId: value.categoryId,
        frequency: 'monthly',
        startDate: new Date(value.startDate).toISOString(),
        merchant: value.merchant || undefined,
        endDate: value.endDate ? new Date(value.endDate).toISOString() : undefined,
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
