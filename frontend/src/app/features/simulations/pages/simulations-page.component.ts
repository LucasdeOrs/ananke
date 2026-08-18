import { Component, OnInit, effect, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { CreateSimulationRequest } from '../../../core/models';
import { CategoriesService } from '../../../core/services/categories.service';
import { NotificationService } from '../../../core/services/notification.service';
import { AppCardComponent } from '../../../shared/components/app-card/app-card.component';
import { LoadingStateComponent } from '../../../shared/components/loading-state/loading-state.component';
import { PageContainerComponent } from '../../../shared/components/page-container/page-container.component';
import { RecommendationListComponent } from '../../../shared/components/recommendation-list/recommendation-list.component';
import { SimulationFormComponent } from '../components/simulation-form/simulation-form.component';
import { SimulationResultComponent } from '../components/simulation-result/simulation-result.component';
import { SimulationStore } from '../state/simulation.store';

// Orchestrator only — provides the feature-scoped SimulationStore, wires
// the form/result components to it, decides when to show a toast. No `GET`
// on init — this feature never lists or loads anything besides the real
// categories (via CategoriesService, for the form's category select).
//
// No EmptyStateComponent/ErrorStateComponent here: there's no "list" that
// can fail to load, and a fieldless simulation error is fully covered by
// the NotificationService toast — the form stays usable regardless, so a
// separate persistent error block would just duplicate the same message.
@Component({
  selector: 'app-simulations-page',
  standalone: true,
  imports: [
    PageContainerComponent,
    AppCardComponent,
    LoadingStateComponent,
    MatButtonModule,
    SimulationFormComponent,
    SimulationResultComponent,
    RecommendationListComponent,
  ],
  providers: [SimulationStore],
  templateUrl: './simulations-page.component.html',
  styleUrl: './simulations-page.component.scss',
})
export class SimulationsPageComponent implements OnInit {
  protected readonly store = inject(SimulationStore);
  private readonly categoriesService = inject(CategoriesService);
  private readonly notification = inject(NotificationService);

  private wasLoading = false;

  constructor() {
    // Edge-detection on loading()/error(), same technique as
    // ExpensesPageComponent/ProfilePageComponent/ChatPageComponent — fires
    // once per failed simulation. A field-matched error (categoryId) is
    // already shown inline by SimulationFormComponent, so only a fieldless
    // error gets a toast here — no duplicate surfacing of the same problem.
    effect(() => {
      const loading = this.store.loading();
      const error = this.store.error();
      if (this.wasLoading && !loading && error && !error.field) {
        this.notification.error(error.friendlyMessage);
      }
      this.wasLoading = loading;
    });
  }

  ngOnInit(): void {
    this.categoriesService.load();
  }

  protected onSimulate(request: CreateSimulationRequest): void {
    this.store.simulate(request);
  }

  protected onReset(): void {
    this.store.reset();
  }
}
