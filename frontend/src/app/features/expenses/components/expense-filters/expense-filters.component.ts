import { Component, computed, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { CategoriesService } from '../../../../core/services/categories.service';

// The only two filters the backend actually supports for GET /expenses
// (docs/frontend-integration-checklist.md): categoryId and month/year.
// No free-text/amount-range filter exists here on purpose — the backend
// doesn't offer one.
export interface ExpenseFilterValue {
  month?: number;
  year?: number;
  categoryId?: string;
}

@Component({
  selector: 'app-expense-filters',
  standalone: true,
  imports: [MatFormFieldModule, MatInputModule, MatButtonModule, MatIconModule],
  templateUrl: './expense-filters.component.html',
  styleUrl: './expense-filters.component.scss',
})
export class ExpenseFiltersComponent {
  protected readonly categoriesService = inject(CategoriesService);

  readonly value = input.required<ExpenseFilterValue>();
  readonly filterChange = output<ExpenseFilterValue>();

  // <input type="month"> works with a single "YYYY-MM" string, not two
  // separate month/year numbers — this bridges the two representations.
  protected readonly periodInputValue = computed(() => {
    const { month, year } = this.value();
    if (!month || !year) {
      return '';
    }
    return `${year}-${String(month).padStart(2, '0')}`;
  });

  protected onCategoryChange(categoryId: string | null): void {
    this.filterChange.emit({ ...this.value(), categoryId: categoryId ?? undefined });
  }

  protected onPeriodChange(periodInputValue: string): void {
    if (!periodInputValue) {
      this.filterChange.emit({ ...this.value(), month: undefined, year: undefined });
      return;
    }
    const [year, month] = periodInputValue.split('-').map(Number);
    this.filterChange.emit({ ...this.value(), month, year });
  }

  protected clear(): void {
    this.filterChange.emit({});
  }
}
