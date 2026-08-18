import { DatePipe } from '@angular/common';
import { Component, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Expense } from '../../../../core/models';
import { CategoriesService } from '../../../../core/services/categories.service';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../../../shared/components/error-state/error-state.component';
import { LoadingStateComponent } from '../../../../shared/components/loading-state/loading-state.component';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';

// Presentational only — one component for both desktop (grid/table look)
// and mobile (stacked cards), CSS-only switch at the 599.98px breakpoint,
// same technique as Dashboard's cards. `loading` covers both the initial
// load (full LoadingState) and "load more" (small inline indicator) —
// distinguished here by whether items are already present.
@Component({
  selector: 'app-expense-list',
  standalone: true,
  imports: [LoadingStateComponent, ErrorStateComponent, EmptyStateComponent, MatButtonModule, MatIconModule, MoneyPipe, DatePipe],
  templateUrl: './expense-list.component.html',
  styleUrl: './expense-list.component.scss',
})
export class ExpenseListComponent {
  protected readonly categoriesService = inject(CategoriesService);

  readonly expenses = input<Expense[]>([]);
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly hasMore = input(false);
  readonly deletingId = input<string | null>(null);

  readonly edit = output<Expense>();
  readonly delete = output<Expense>();
  readonly retry = output<void>();
  readonly loadMore = output<void>();
  readonly clearFilters = output<void>();
}
