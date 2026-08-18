import { Component, Injector, OnInit, computed, effect, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Goal } from '../../../core/models';
import { NotificationService } from '../../../core/services/notification.service';
import { AppCardComponent } from '../../../shared/components/app-card/app-card.component';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { PageContainerComponent } from '../../../shared/components/page-container/page-container.component';
import { GoalFormComponent, GoalFormDialogData } from '../components/goal-form/goal-form.component';
import { GoalListComponent } from '../components/goal-list/goal-list.component';
import { GoalStore } from '../state/goal.store';

// Orchestrator only — provides the feature-scoped GoalStore, wires the
// period picker/list/dialogs together, decides when to show a
// notification. No HTTP, no formatting/calculation logic of its own. Same
// structure as BudgetsPageComponent (period picker) combined with
// CategoriesPageComponent (delete + confirmation, since Goal has DELETE
// unlike Budget).
//
// Dialogs are opened with an explicit `injector: this.injector` — MatDialog
// does NOT inherit the opener's injector by default.
@Component({
  selector: 'app-goals-page',
  standalone: true,
  imports: [
    PageContainerComponent,
    AppCardComponent,
    GoalListComponent,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  providers: [GoalStore],
  templateUrl: './goals-page.component.html',
  styleUrl: './goals-page.component.scss',
})
export class GoalsPageComponent implements OnInit {
  protected readonly store = inject(GoalStore);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly notification = inject(NotificationService);

  protected readonly periodInputValue = computed(() => {
    const { month, year } = this.store.filter();
    return `${year}-${String(month).padStart(2, '0')}`;
  });

  private previousDeletingId: string | null = null;

  constructor() {
    // Detects the *edge* where a delete just finished — same pattern as
    // CategoriesPageComponent.
    effect(() => {
      const deletingId = this.store.deletingId();
      const deleteError = this.store.deleteError();
      if (this.previousDeletingId && !deletingId) {
        if (deleteError) {
          this.notification.error(deleteError);
        } else {
          this.notification.success('Goal deleted.');
        }
      }
      this.previousDeletingId = deletingId;
    });
  }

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

  protected openCreateDialog(): void {
    this.openFormDialog({ mode: 'create', period: this.store.filter() });
  }

  protected onEdit(goal: Goal): void {
    this.openFormDialog({ mode: 'edit', goal });
  }

  protected onDelete(goal: Goal): void {
    const data: ConfirmDialogData = {
      title: 'Delete goal',
      message: `Delete "${goal.type}"? This can't be undone.`,
      confirmLabel: 'Delete',
      destructive: true,
    };

    this.dialog
      .open(ConfirmDialogComponent, { data })
      .afterClosed()
      .subscribe((confirmed) => {
        if (confirmed) {
          this.store.delete(goal.id);
        }
      });
  }

  private openFormDialog(data: GoalFormDialogData): void {
    this.dialog.open(GoalFormComponent, {
      data,
      injector: this.injector,
      width: '480px',
      maxWidth: '95vw',
    });
  }
}
