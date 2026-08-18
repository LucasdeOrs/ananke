import { Component, inject, input, output } from '@angular/core';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { CategoryAmount } from '../../../../core/models';
import { CategoriesService } from '../../../../core/services/categories.service';
import { AppCardComponent } from '../../../../shared/components/app-card/app-card.component';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../../../shared/components/error-state/error-state.component';
import { LoadingStateComponent } from '../../../../shared/components/loading-state/loading-state.component';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';

// Presentational only — categories come straight from GET /insights/monthly
// (already sorted highest-first by the backend). No chart — a plain ranked
// list with a percentage bar (mat-progress-bar, same as
// BudgetOverviewCardComponent), same "no calendars/charts" scope decision as
// Recurring Expenses (Phase 3.4).
@Component({
  selector: 'app-top-categories-card',
  standalone: true,
  imports: [
    AppCardComponent,
    LoadingStateComponent,
    ErrorStateComponent,
    EmptyStateComponent,
    MatProgressBarModule,
    MoneyPipe,
  ],
  templateUrl: './top-categories-card.component.html',
  styleUrl: './top-categories-card.component.scss',
})
export class TopCategoriesCardComponent {
  protected readonly categoriesService = inject(CategoriesService);

  readonly categories = input<CategoryAmount[]>([]);
  readonly loading = input(false);
  readonly error = input<string | null>(null);

  readonly retry = output<void>();
}
