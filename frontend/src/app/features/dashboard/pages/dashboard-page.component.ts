import { Component, OnInit, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { CategoriesService } from '../../../core/services/categories.service';
import { AppCardComponent } from '../../../shared/components/app-card/app-card.component';
import { FinancialSummaryCardComponent } from '../../../shared/components/financial-summary-card/financial-summary-card.component';
import { PageContainerComponent } from '../../../shared/components/page-container/page-container.component';
import { RecommendationListComponent } from '../../../shared/components/recommendation-list/recommendation-list.component';
import { SafeToSpendCardComponent } from '../../../shared/components/safe-to-spend-card/safe-to-spend-card.component';
import { BudgetOverviewCardComponent } from '../components/budget-overview-card/budget-overview-card.component';
import { RecentExpensesCardComponent } from '../components/recent-expenses-card/recent-expenses-card.component';
import { DashboardStore } from '../state/dashboard.store';

// Orchestrator only — provides the feature-scoped DashboardStore, triggers
// the initial load, and wires each card's (data, loading, error, retry) to
// the store. No HTTP, no formatting/calculation logic of its own.
//
// The quick-actions row deliberately uses plain <a routerLink> + MatIcon,
// not MatButtonModule: combining Material's button directive with
// RouterLink on the same lazy-loaded element was empirically found (build
// size bisection, see Phase 2.2 report) to pull ~20kB into the *eager*
// bundle even though this component is entirely lazy-loaded — MatIconModule
// alone carries no such cost (already used lazily everywhere via
// EmptyState). Styled instead with tokens.scss to look equivalent to a
// stroked button.
@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [
    PageContainerComponent,
    AppCardComponent,
    RecommendationListComponent,
    FinancialSummaryCardComponent,
    SafeToSpendCardComponent,
    BudgetOverviewCardComponent,
    RecentExpensesCardComponent,
    RouterLink,
    MatIconModule,
  ],
  providers: [DashboardStore],
  templateUrl: './dashboard-page.component.html',
  styleUrl: './dashboard-page.component.scss',
})
export class DashboardPageComponent implements OnInit {
  protected readonly store = inject(DashboardStore);
  private readonly categoriesService = inject(CategoriesService);

  ngOnInit(): void {
    this.store.refresh();
    this.categoriesService.load();
  }
}
