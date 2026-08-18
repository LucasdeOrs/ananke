import { Component, input, output } from '@angular/core';
import { ProjectionResult } from '../../../core/models';
import { AppCardComponent } from '../app-card/app-card.component';
import { ErrorStateComponent } from '../error-state/error-state.component';
import { LoadingStateComponent } from '../loading-state/loading-state.component';
import { MoneyPipe } from '../../pipes/money.pipe';

// Presentational only — every figure shown here comes straight from
// ProjectionResult (GET /planning/projection), never recalculated. Folds
// what would otherwise be a separate "Projection" card into this one, since
// both draw on exactly the same endpoint and top-level fields (approved
// Phase 2.2 decision, see docs/frontend-architecture.md). Promoted from
// features/dashboard/components to shared/components in Phase 2.9 once
// Planning became a second real consumer.
@Component({
  selector: 'app-financial-summary-card',
  standalone: true,
  imports: [AppCardComponent, LoadingStateComponent, ErrorStateComponent, MoneyPipe],
  templateUrl: './financial-summary-card.component.html',
  styleUrl: './financial-summary-card.component.scss',
})
export class FinancialSummaryCardComponent {
  readonly data = input<ProjectionResult | null>(null);
  readonly loading = input(false);
  readonly error = input<string | null>(null);

  readonly retry = output<void>();
}
