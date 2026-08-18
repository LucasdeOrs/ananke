import { DatePipe } from '@angular/common';
import { Component, inject, input, output } from '@angular/core';
import { Expense } from '../../../../core/models';
import { CategoriesService } from '../../../../core/services/categories.service';
import { AppCardComponent } from '../../../../shared/components/app-card/app-card.component';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../../../shared/components/error-state/error-state.component';
import { LoadingStateComponent } from '../../../../shared/components/loading-state/loading-state.component';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';

// Presentational only — renders exactly what GET /expenses?limit=5 returns,
// most-recent-first (ordering is the backend's, see
// prisma-expense.repository.ts). No field shown here is invented.
@Component({
  selector: 'app-recent-expenses-card',
  standalone: true,
  imports: [AppCardComponent, LoadingStateComponent, ErrorStateComponent, EmptyStateComponent, MoneyPipe, DatePipe],
  templateUrl: './recent-expenses-card.component.html',
  styleUrl: './recent-expenses-card.component.scss',
})
export class RecentExpensesCardComponent {
  protected readonly categoriesService = inject(CategoriesService);

  readonly data = input<Expense[]>([]);
  readonly loading = input(false);
  readonly error = input<string | null>(null);

  readonly retry = output<void>();
}
