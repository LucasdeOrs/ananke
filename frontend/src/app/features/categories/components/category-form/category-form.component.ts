import { Component, effect, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ApiError, Category } from '../../../../core/models';
import { NotificationService } from '../../../../core/services/notification.service';
import { CategoryStore } from '../../state/category.store';

export type CategoryFormDialogData = { mode: 'create' } | { mode: 'edit'; category: Category };

// Content of the create/edit MatDialog (opened directly, no separate
// "category-dialog" wrapper) — same structure as ExpenseFormComponent/
// BudgetFormComponent. Injects the SAME CategoryStore instance
// CategoriesPageComponent provides, via the explicit `injector` passed to
// `dialog.open()` (MatDialog does not inherit the opener's injector by
// default).
//
// Single field: `name` (required, max 50 — matches the backend's
// @db.VarChar(50)/@MaxLength(50)). No color/icon (out of scope for this
// phase), no <select> of any kind (nothing to choose from), so no
// matNativeControl need arises here.
@Component({
  selector: 'app-category-form',
  standalone: true,
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  templateUrl: './category-form.component.html',
  styleUrl: './category-form.component.scss',
})
export class CategoryFormComponent {
  private readonly dialogRef = inject(MatDialogRef<CategoryFormComponent, boolean>);
  protected readonly data = inject<CategoryFormDialogData>(MAT_DIALOG_DATA);
  protected readonly store = inject(CategoryStore);
  private readonly notification = inject(NotificationService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly isEditMode = this.data.mode === 'edit';
  protected readonly saving = this.store.saving;

  private submitted = false;

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(50)]],
  });

  constructor() {
    if (this.data.mode === 'edit') {
      this.form.patchValue({ name: this.data.category.name });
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
        this.notification.success(this.isEditMode ? 'Category updated.' : 'Category created.');
        this.dialogRef.close(true);
      }
    });
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const name = this.form.getRawValue().name;

    this.submitted = true;
    if (this.data.mode === 'edit') {
      this.store.update(this.data.category.id, { name });
    } else {
      this.store.create({ name });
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
