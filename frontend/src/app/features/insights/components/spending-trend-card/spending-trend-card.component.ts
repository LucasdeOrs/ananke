import { Component, computed, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { SpendingTrend } from '../../../../core/models';
import { AppCardComponent } from '../../../../shared/components/app-card/app-card.component';
import { ErrorStateComponent } from '../../../../shared/components/error-state/error-state.component';
import { LoadingStateComponent } from '../../../../shared/components/loading-state/loading-state.component';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';

// Presentational only — totalSpent/spendingTrend come straight from
// GET /insights/monthly (MonthlyInsightsResult), never recalculated here.
// changePercent is null when there's no previous-period baseline to compare
// against (backend-computed, see insight.calculator.ts) — rendered as "—",
// never as 0% or an invented value.
@Component({
  selector: 'app-spending-trend-card',
  standalone: true,
  imports: [AppCardComponent, LoadingStateComponent, ErrorStateComponent, MatIconModule, MoneyPipe],
  templateUrl: './spending-trend-card.component.html',
  styleUrl: './spending-trend-card.component.scss',
})
export class SpendingTrendCardComponent {
  readonly totalSpent = input<number | null>(null);
  readonly trend = input<SpendingTrend | null>(null);
  readonly loading = input(false);
  readonly error = input<string | null>(null);

  readonly retry = output<void>();

  protected readonly direction = computed<'up' | 'down' | 'flat'>(() => {
    const changeAmount = this.trend()?.changeAmount ?? 0;
    if (changeAmount > 0) return 'up';
    if (changeAmount < 0) return 'down';
    return 'flat';
  });
}
