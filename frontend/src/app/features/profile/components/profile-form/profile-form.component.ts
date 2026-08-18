import { Component, effect, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ApiError, FinancialProfile, UpdateFinancialProfileRequest } from '../../../../core/models';

// Purely presentational — no MatDialog (there is no list to keep visible
// behind a modal, unlike Expenses/Budgets: a financial profile is a single
// record that always exists), no service injection. ProfilePageComponent
// owns ProfileStore/NotificationService and passes profile/saving/
// saveError in, reacting to `save` out.
//
// One form, one Save button for all 4 fields together (approved Phase 2.5
// decision) — the API supports partial PATCH-style updates, but the form
// always submits its current full state rather than per-field saves.
//
// monthlyIncome/investmentGoal: reais in the form, integer cents in the
// contract (same convention as Expense.amount/Budget.limitAmount) —
// conversion happens only here, at the edges. Zero is a valid value for
// both (FinancialProfile.entity.ts: "not configured yet" is meaningful,
// not an error) — Validators.min(0), not min(0.01) like Expense/Budget.
//
// currency/timezone: plain text inputs, maxlength mirroring
// UpdateProfileDto exactly (10/50) — the backend defines no enum/whitelist
// of valid values, so no dropdown is invented here.
@Component({
  selector: 'app-profile-form',
  standalone: true,
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  templateUrl: './profile-form.component.html',
  styleUrl: './profile-form.component.scss',
})
export class ProfileFormComponent {
  private readonly fb = inject(FormBuilder).nonNullable;

  readonly profile = input<FinancialProfile | null>(null);
  readonly saving = input(false);
  readonly saveError = input<ApiError | null>(null);

  readonly save = output<UpdateFinancialProfileRequest>();

  protected readonly form = this.fb.group({
    monthlyIncome: this.fb.control<number | null>(null, [Validators.required, Validators.min(0)]),
    investmentGoal: this.fb.control<number | null>(null, [Validators.required, Validators.min(0)]),
    currency: ['', [Validators.required, Validators.maxLength(10)]],
    timezone: ['', [Validators.required, Validators.maxLength(50)]],
  });

  constructor() {
    effect(() => {
      const profile = this.profile();
      if (!profile) {
        return;
      }
      this.form.patchValue({
        monthlyIncome: profile.monthlyIncome / 100,
        investmentGoal: profile.investmentGoal / 100,
        currency: profile.currency,
        timezone: profile.timezone,
      });
    });

    // Field-level server errors only — a bare 400 VALIDATION_ERROR from
    // class-validator has no `field` (verified against main.ts's
    // ValidationPipe, no custom exceptionFactory) and never reaches this;
    // ProfilePageComponent shows those via NotificationService instead.
    effect(() => {
      const error = this.saveError();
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
    this.save.emit({
      monthlyIncome: Math.round(value.monthlyIncome! * 100),
      investmentGoal: Math.round(value.investmentGoal! * 100),
      currency: value.currency,
      timezone: value.timezone,
    });
  }
}
