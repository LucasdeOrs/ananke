import { SlicePipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RecurringExpense } from '../../../../core/models';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../../../shared/components/error-state/error-state.component';
import { LoadingStateComponent } from '../../../../shared/components/loading-state/loading-state.component';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';

// Presentational only — same structure as GoalListComponent (edit + delete
// per row, deletingId disables the row). No calendar/chart, per the
// approved Phase 3.4 UX scope — start/end dates are shown as plain text.
@Component({
  selector: 'app-recurring-expense-list',
  standalone: true,
  imports: [
    LoadingStateComponent,
    ErrorStateComponent,
    EmptyStateComponent,
    MatButtonModule,
    MatIconModule,
    MoneyPipe,
    SlicePipe,
  ],
  templateUrl: './recurring-expense-list.component.html',
  styleUrl: './recurring-expense-list.component.scss',
})
export class RecurringExpenseListComponent {
  readonly recurringExpenses = input<RecurringExpense[]>([]);
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly deletingId = input<string | null>(null);

  readonly edit = output<RecurringExpense>();
  readonly delete = output<RecurringExpense>();
  readonly retry = output<void>();
  readonly create = output<void>();
}
