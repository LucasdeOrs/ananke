import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Goal } from '../../../../core/models';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../../../shared/components/error-state/error-state.component';
import { LoadingStateComponent } from '../../../../shared/components/loading-state/loading-state.component';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';

// Presentational only — same structure as CategoryListComponent (edit +
// delete per row, deletingId disables the row), plus a Target Amount column
// (MoneyPipe, never recalculated here). Period isn't shown per-row — the
// list is always already scoped to one period by the page.
@Component({
  selector: 'app-goal-list',
  standalone: true,
  imports: [LoadingStateComponent, ErrorStateComponent, EmptyStateComponent, MatButtonModule, MatIconModule, MoneyPipe],
  templateUrl: './goal-list.component.html',
  styleUrl: './goal-list.component.scss',
})
export class GoalListComponent {
  readonly goals = input<Goal[]>([]);
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly deletingId = input<string | null>(null);

  readonly edit = output<Goal>();
  readonly delete = output<Goal>();
  readonly retry = output<void>();
  readonly create = output<void>();
}
