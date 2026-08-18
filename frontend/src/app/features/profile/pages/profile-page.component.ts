import { Component, OnInit, effect, inject } from '@angular/core';
import { UpdateFinancialProfileRequest } from '../../../core/models';
import { NotificationService } from '../../../core/services/notification.service';
import { AppCardComponent } from '../../../shared/components/app-card/app-card.component';
import { ErrorStateComponent } from '../../../shared/components/error-state/error-state.component';
import { LoadingStateComponent } from '../../../shared/components/loading-state/loading-state.component';
import { PageContainerComponent } from '../../../shared/components/page-container/page-container.component';
import { ProfileFormComponent } from '../components/profile-form/profile-form.component';
import { ProfileStore } from '../state/profile.store';

// Orchestrator only — provides the feature-scoped ProfileStore, triggers
// the initial load, and decides when to show a notification. No HTTP, no
// form/validation logic of its own (that lives in ProfileFormComponent).
//
// No EmptyState: the profile always exists (seed-provisioned, no create
// operation in this API) — only loading/error/success apply, same
// reasoning already used for Dashboard's Financial Summary/Safe-to-Spend
// cards.
@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [PageContainerComponent, AppCardComponent, LoadingStateComponent, ErrorStateComponent, ProfileFormComponent],
  providers: [ProfileStore],
  templateUrl: './profile-page.component.html',
  styleUrl: './profile-page.component.scss',
})
export class ProfilePageComponent implements OnInit {
  protected readonly store = inject(ProfileStore);
  private readonly notification = inject(NotificationService);

  private wasSaving = false;

  constructor() {
    // Detects the *edge* where a save just finished (was saving, now
    // isn't) — fires exactly once per save. A field-level error is already
    // shown inline by ProfileFormComponent, so only a fielded-less error
    // (or no error at all) gets a toast here.
    effect(() => {
      const saving = this.store.saving();
      const error = this.store.saveError();
      if (this.wasSaving && !saving) {
        if (!error) {
          this.notification.success('Profile updated.');
        } else if (!error.field) {
          this.notification.error(error.friendlyMessage);
        }
      }
      this.wasSaving = saving;
    });
  }

  ngOnInit(): void {
    this.store.load();
  }

  protected onSave(request: UpdateFinancialProfileRequest): void {
    this.store.update(request);
  }
}
