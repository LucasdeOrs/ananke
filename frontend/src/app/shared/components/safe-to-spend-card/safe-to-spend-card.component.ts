import { Component, input, output } from '@angular/core';
import { SafeToSpendResult } from '../../../core/models';
import { AppCardComponent } from '../app-card/app-card.component';
import { ErrorStateComponent } from '../error-state/error-state.component';
import { LoadingStateComponent } from '../loading-state/loading-state.component';
import { MoneyPipe } from '../../pipes/money.pipe';

// Presentational only — safeSpendingLimit/confidence come straight from
// GET /planning/safe-to-spend, never recalculated here. Promoted from
// features/dashboard/components to shared/components in Phase 2.9 once
// Planning became a second real consumer.
@Component({
  selector: 'app-safe-to-spend-card',
  standalone: true,
  imports: [AppCardComponent, LoadingStateComponent, ErrorStateComponent, MoneyPipe],
  templateUrl: './safe-to-spend-card.component.html',
  styleUrl: './safe-to-spend-card.component.scss',
})
export class SafeToSpendCardComponent {
  readonly data = input<SafeToSpendResult | null>(null);
  readonly loading = input(false);
  readonly error = input<string | null>(null);

  readonly retry = output<void>();
}
