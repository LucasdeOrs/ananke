import { Component, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Budget } from '../../../../core/models';
import { CategoriesService } from '../../../../core/services/categories.service';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../../../shared/components/error-state/error-state.component';
import { LoadingStateComponent } from '../../../../shared/components/loading-state/loading-state.component';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';

// Presentational only — limit/consumed/remaining/utilization/status all
// come straight from GET /budgets, never recalculated here. Reuses the
// same visual language as Dashboard's BudgetOverviewCard (mat-progress-bar
// + the domain's own 2 statuses, within_limit/exceeded) without copying
// that component — no third "near limit" visual state is invented, since
// `status` is binary in the domain. No delete action — the endpoint
// doesn't exist.
@Component({
  selector: 'app-budget-list',
  standalone: true,
  imports: [
    LoadingStateComponent,
    ErrorStateComponent,
    EmptyStateComponent,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MoneyPipe,
  ],
  templateUrl: './budget-list.component.html',
  styleUrl: './budget-list.component.scss',
})
export class BudgetListComponent {
  protected readonly categoriesService = inject(CategoriesService);

  readonly budgets = input<Budget[]>([]);
  readonly loading = input(false);
  readonly error = input<string | null>(null);

  readonly edit = output<Budget>();
  readonly retry = output<void>();
  readonly create = output<void>();
}
