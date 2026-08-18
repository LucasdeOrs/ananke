import { Component, OnInit, computed, inject } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { AppCardComponent } from '../../../shared/components/app-card/app-card.component';
import { FinancialSummaryCardComponent } from '../../../shared/components/financial-summary-card/financial-summary-card.component';
import { PageContainerComponent } from '../../../shared/components/page-container/page-container.component';
import { RecommendationListComponent } from '../../../shared/components/recommendation-list/recommendation-list.component';
import { SafeToSpendCardComponent } from '../../../shared/components/safe-to-spend-card/safe-to-spend-card.component';
import { PlanningStore } from '../state/planning.store';

// Orchestrator only — provides the feature-scoped PlanningStore, wires the
// period picker and the two (already shared, already presentational) cards
// to it. No HTTP, no formatting/calculation logic of its own. Read-only:
// no create/edit/delete, so no MatDialogModule, no form beyond the period
// picker.
//
// The period picker is the one thing Dashboard's fixed-current-period view
// of the same two endpoints doesn't offer — same `<input matInput
// type="month">` pattern already validated in BudgetsPageComponent (Phase
// 2.4), not `matNativeControl` (that's reserved for `<select>` dropdowns).
@Component({
  selector: 'app-planning-page',
  standalone: true,
  imports: [
    PageContainerComponent,
    AppCardComponent,
    RecommendationListComponent,
    FinancialSummaryCardComponent,
    SafeToSpendCardComponent,
    MatFormFieldModule,
    MatInputModule,
  ],
  providers: [PlanningStore],
  templateUrl: './planning-page.component.html',
  styleUrl: './planning-page.component.scss',
})
export class PlanningPageComponent implements OnInit {
  protected readonly store = inject(PlanningStore);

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
