import { Component, Injector, OnInit, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Budget } from '../../../core/models';
import { CategoriesService } from '../../../core/services/categories.service';
import { AppCardComponent } from '../../../shared/components/app-card/app-card.component';
import { PageContainerComponent } from '../../../shared/components/page-container/page-container.component';
import { RecommendationListComponent } from '../../../shared/components/recommendation-list/recommendation-list.component';
import { MoneyPipe } from '../../../shared/pipes/money.pipe';
import { BudgetFormComponent, BudgetFormDialogData } from '../components/budget-form/budget-form.component';
import { BudgetListComponent } from '../components/budget-list/budget-list.component';
import { BudgetStore } from '../state/budget.store';

// Orchestrator only — provides the feature-scoped BudgetStore, wires the
// period input / summary / list / dialog together. No HTTP, no
// formatting/calculation logic of its own — the aggregate summary
// (totalBudget/remainingBudget/utilization) is displayed exactly as
// GET /budgets already returns it, never recomputed here.
//
// Dialogs are opened with an explicit `injector: this.injector` — same
// finding as Phase 2.3's ExpensesPageComponent: MatDialog does not inherit
// the opener's injector by default, so without this BudgetFormComponent's
// `inject(BudgetStore)` would resolve a different instance.
//
// Success/error notifications for create/update are fired by
// BudgetFormComponent itself (same as ExpenseFormComponent in Phase 2.3),
// not here — there's no delete operation at this page level that would
// need its own notification, unlike ExpensesPageComponent.
@Component({
  selector: 'app-budgets-page',
  standalone: true,
  imports: [
    PageContainerComponent,
    AppCardComponent,
    RecommendationListComponent,
    BudgetListComponent,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MoneyPipe,
  ],
  providers: [BudgetStore],
  templateUrl: './budgets-page.component.html',
  styleUrl: './budgets-page.component.scss',
})
export class BudgetsPageComponent implements OnInit {
  protected readonly store = inject(BudgetStore);
  protected readonly categoriesService = inject(CategoriesService);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);

  protected readonly periodInputValue = computed(() => {
    const { month, year } = this.store.filter();
    return `${year}-${String(month).padStart(2, '0')}`;
  });

  ngOnInit(): void {
    this.store.load();
    this.categoriesService.load();
  }

  protected onPeriodChange(periodInputValue: string): void {
    if (!periodInputValue) {
      return;
    }
    const [year, month] = periodInputValue.split('-').map(Number);
    this.store.load({ month, year });
  }

  protected openCreateDialog(): void {
    this.openFormDialog({ mode: 'create', period: this.store.filter() });
  }

  protected onEdit(budget: Budget): void {
    this.openFormDialog({ mode: 'edit', budget });
  }

  private openFormDialog(data: BudgetFormDialogData): void {
    this.dialog.open(BudgetFormComponent, {
      data,
      injector: this.injector,
      width: '480px',
      maxWidth: '95vw',
    });
  }
}
