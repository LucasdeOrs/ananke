import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Category } from '../../../../core/models';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../../../shared/components/error-state/error-state.component';
import { LoadingStateComponent } from '../../../../shared/components/loading-state/loading-state.component';

// Presentational only — same structure as ExpenseListComponent/
// BudgetListComponent, simplified to a single "Name" column since Category
// has nothing else to show in this phase (no color/icon/isDefault exposed).
@Component({
  selector: 'app-category-list',
  standalone: true,
  imports: [LoadingStateComponent, ErrorStateComponent, EmptyStateComponent, MatButtonModule, MatIconModule],
  templateUrl: './category-list.component.html',
  styleUrl: './category-list.component.scss',
})
export class CategoryListComponent {
  readonly categories = input<Category[]>([]);
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly deletingId = input<string | null>(null);

  readonly edit = output<Category>();
  readonly delete = output<Category>();
  readonly retry = output<void>();
  readonly create = output<void>();
}
