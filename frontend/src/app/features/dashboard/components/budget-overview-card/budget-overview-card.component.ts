import { Component, inject, input, output } from '@angular/core';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { BudgetList } from '../../../../core/models';
import { CategoriesService } from '../../../../core/services/categories.service';
import { AppCardComponent } from '../../../../shared/components/app-card/app-card.component';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../../../shared/components/error-state/error-state.component';
import { LoadingStateComponent } from '../../../../shared/components/loading-state/loading-state.component';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';

// Presentational only — limit/consumed/remaining/utilization/status all
// come straight from GET /budgets (BudgetView), never recalculated here.
// `mat-progress-bar` clamps its own [0,100] internally, so utilization
// values above 100 (an exceeded budget) render safely without extra
// clamping in the template.
@Component({
  selector: 'app-budget-overview-card',
  standalone: true,
  imports: [
    AppCardComponent,
    LoadingStateComponent,
    ErrorStateComponent,
    EmptyStateComponent,
    MatProgressBarModule,
    MoneyPipe,
  ],
  templateUrl: './budget-overview-card.component.html',
  styleUrl: './budget-overview-card.component.scss',
})
export class BudgetOverviewCardComponent {
  protected readonly categoriesService = inject(CategoriesService);

  readonly data = input<BudgetList | null>(null);
  readonly loading = input(false);
  readonly error = input<string | null>(null);

  readonly retry = output<void>();
}
