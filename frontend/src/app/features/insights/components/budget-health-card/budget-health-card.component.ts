import { Component, input, output } from '@angular/core';
import { BudgetHealthSummary } from '../../../../core/models';
import { AppCardComponent } from '../../../../shared/components/app-card/app-card.component';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../../../shared/components/error-state/error-state.component';
import { LoadingStateComponent } from '../../../../shared/components/loading-state/loading-state.component';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';

// Presentational only — counts come straight from GET /insights/monthly
// (BudgetHealthSummary), computed server-side using the exact same 80%
// "approaching" threshold the Recommendation Engine uses for BUDGET_WARNING
// — never a second, independent definition on the frontend.
@Component({
  selector: 'app-budget-health-card',
  standalone: true,
  imports: [AppCardComponent, LoadingStateComponent, ErrorStateComponent, EmptyStateComponent, MoneyPipe],
  templateUrl: './budget-health-card.component.html',
  styleUrl: './budget-health-card.component.scss',
})
export class BudgetHealthCardComponent {
  readonly health = input<BudgetHealthSummary | null>(null);
  readonly loading = input(false);
  readonly error = input<string | null>(null);

  readonly retry = output<void>();
}
