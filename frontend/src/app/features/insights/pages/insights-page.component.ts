import { Component, OnInit, computed, inject } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { AppCardComponent } from '../../../shared/components/app-card/app-card.component';
import { PageContainerComponent } from '../../../shared/components/page-container/page-container.component';
import { RecommendationListComponent } from '../../../shared/components/recommendation-list/recommendation-list.component';
import { BudgetHealthCardComponent } from '../components/budget-health-card/budget-health-card.component';
import { SpendingTrendCardComponent } from '../components/spending-trend-card/spending-trend-card.component';
import { TopCategoriesCardComponent } from '../components/top-categories-card/top-categories-card.component';
import { InsightsStore } from '../state/insights.store';

// Orchestrator only — provides the feature-scoped InsightsStore, wires the
// period picker and the three (feature-specific) presentational cards to
// it. Read-only: no create/edit/delete, so no MatDialogModule, no form
// beyond the period picker (same shape as PlanningPageComponent).
@Component({
  selector: 'app-insights-page',
  standalone: true,
  imports: [
    PageContainerComponent,
    AppCardComponent,
    RecommendationListComponent,
    SpendingTrendCardComponent,
    TopCategoriesCardComponent,
    BudgetHealthCardComponent,
    MatFormFieldModule,
    MatInputModule,
  ],
  providers: [InsightsStore],
  templateUrl: './insights-page.component.html',
  styleUrl: './insights-page.component.scss',
})
export class InsightsPageComponent implements OnInit {
  protected readonly store = inject(InsightsStore);

  protected readonly periodInputValue = computed(() => {
    const { month, year } = this.store.filter();
    return `${year}-${String(month).padStart(2, '0')}`;
  });

  ngOnInit(): void {
    this.store.load();
  }

  protected onPeriodChange(periodInputValue: string): void {
    if (!periodInputValue) {
      return;
    }
    const [year, month] = periodInputValue.split('-').map(Number);
    this.store.load({ month, year });
  }
}
