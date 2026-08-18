import { Component, effect, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ApiError, CreateSimulationRequest } from '../../../../core/models';
import { CategoriesService } from '../../../../core/services/categories.service';

// Purely presentational — no SimulationStore/NotificationService injected
// (SimulationsPageComponent owns both). `<select matNativeControl>`, not
// `MatSelectModule` — same reasoning as every other form in this app since
// Phase 2.3. No MatDialogModule — this form lives directly on the page.
//
// amount: reais in the form, integer cents in the contract
// (Validators.min(0.01) — the DTO requires `amount > 0`, unlike Financial
// Profile's monthlyIncome/investmentGoal which allow zero).
@Component({
  selector: 'app-simulation-form',
  standalone: true,
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  templateUrl: './simulation-form.component.html',
  styleUrl: './simulation-form.component.scss',
})
export class SimulationFormComponent {
  private readonly fb = inject(FormBuilder).nonNullable;
  protected readonly categoriesService = inject(CategoriesService);

  readonly loading = input(false);
  readonly error = input<ApiError | null>(null);

  readonly simulate = output<CreateSimulationRequest>();

  protected readonly form = this.fb.group({
    amount: this.fb.control<number | null>(null, [Validators.required, Validators.min(0.01)]),
    description: ['', Validators.maxLength(255)],
    categoryId: [''],
  });

  constructor() {
    // Only CATEGORY_NOT_FOUND (field: 'categoryId') is ever mappable here —
    // a bare VALIDATION_ERROR for amount <= 0 has no field (class-validator
    // default, see docs/frontend-architecture.md's Phase 2.5 entry) and is
    // shown via NotificationService by the page instead.
    effect(() => {
      const error = this.error();
      if (error?.field && this.form.contains(error.field)) {
        this.form.get(error.field)?.setErrors({ server: error.message });
      }
    });
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    this.simulate.emit({
      amount: Math.round(value.amount! * 100),
      description: value.description || undefined,
      categoryId: value.categoryId || undefined,
    });
  }
}
