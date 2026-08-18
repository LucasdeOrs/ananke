import { Component, effect, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ApiError, CreateExpenseRequest, Expense } from '../../../../core/models';
import { CategoriesService } from '../../../../core/services/categories.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { ExpenseStore } from '../../state/expense.store';

export type ExpenseFormDialogData = { mode: 'create' } | { mode: 'edit'; expense: Expense };

// Content of the create/edit MatDialog (opened directly, like
// ConfirmDialogComponent — no separate "expense-dialog" wrapper). Injects
// the SAME ExpenseStore instance ExpensesPageComponent provides, via the
// explicit `injector` passed to `dialog.open()` (MatDialog does NOT inherit
// the opener's injector by default — verified against
// MatDialogConfig.injector's docs before relying on it).
//
// Monetary value: the form field is reais (decimal), the contract is
// integer cents — conversion happens only here, at the edges (submit /
// edit-populate), never via MoneyPipe (display-only).
//
// Category field is `<select matNativeControl>` (MatInputModule's own
// selector for native controls), not `<mat-select>` — empirically found
// (build-size bisection, see Phase 2.3 report) that `MatSelectModule`
// alone (CDK Overlay + listbox + a11y) was the dominant contributor to a
// ~76kB bundle-budget overage. `matNativeControl` keeps the Material
// form-field look without any of that overlay machinery.
@Component({
  selector: 'app-expense-form',
  standalone: true,
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  templateUrl: './expense-form.component.html',
  styleUrl: './expense-form.component.scss',
})
export class ExpenseFormComponent {
  private readonly dialogRef = inject(MatDialogRef<ExpenseFormComponent, boolean>);
  protected readonly data = inject<ExpenseFormDialogData>(MAT_DIALOG_DATA);
  protected readonly store = inject(ExpenseStore);
  protected readonly categoriesService = inject(CategoriesService);
  private readonly notification = inject(NotificationService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly isEditMode = this.data.mode === 'edit';
  protected readonly saving = this.store.saving;

  private submitted = false;

  protected readonly form = this.fb.group({
    description: ['', [Validators.required, Validators.maxLength(255)]],
    amount: this.fb.control<number | null>(null, [Validators.required, Validators.min(0.01)]),
    categoryId: ['', Validators.required],
    merchant: ['', Validators.maxLength(255)],
    paymentMethod: ['', Validators.maxLength(50)],
    occurredAt: ['', Validators.required],
    notes: [''],
  });

  constructor() {
    if (this.data.mode === 'edit') {
      const expense = this.data.expense;
      this.form.patchValue({
        description: expense.description,
        amount: expense.amount / 100,
        categoryId: expense.categoryId,
        merchant: expense.merchant ?? '',
        paymentMethod: expense.paymentMethod ?? '',
        occurredAt: expense.occurredAt.slice(0, 10),
        notes: expense.notes ?? '',
      });
    }

    // Reacts to the shared store's saving/saveError once *this* dialog
    // triggered a submit — never on stale state left over from a previous
    // dialog instance, since `submitted` always starts false here.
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
        this.notification.success(this.isEditMode ? 'Expense updated.' : 'Expense created.');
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
    const request: CreateExpenseRequest = {
      description: value.description,
      amount: Math.round(value.amount! * 100),
      categoryId: value.categoryId,
      merchant: value.merchant || undefined,
      paymentMethod: value.paymentMethod || undefined,
      occurredAt: new Date(value.occurredAt).toISOString(),
      notes: value.notes || undefined,
    };

    this.submitted = true;
    if (this.data.mode === 'edit') {
      this.store.update(this.data.expense.id, request);
    } else {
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
