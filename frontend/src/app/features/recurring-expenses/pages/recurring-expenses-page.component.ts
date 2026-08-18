import { Component, Injector, OnInit, effect, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { RecurringExpense } from '../../../core/models';
import { CategoriesService } from '../../../core/services/categories.service';
import { NotificationService } from '../../../core/services/notification.service';
import { AppCardComponent } from '../../../shared/components/app-card/app-card.component';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { PageContainerComponent } from '../../../shared/components/page-container/page-container.component';
import {
  RecurringExpenseFormComponent,
  RecurringExpenseFormDialogData,
} from '../components/recurring-expense-form/recurring-expense-form.component';
import { RecurringExpenseListComponent } from '../components/recurring-expense-list/recurring-expense-list.component';
import { RecurringExpenseStore } from '../state/recurring-expense.store';

// Orchestrator only — provides the feature-scoped RecurringExpenseStore,
// wires the list/dialogs together, decides when to show a notification. No
// HTTP, no formatting/calculation logic of its own. Same structure as
// GoalsPageComponent, minus the period picker (GET /recurring-expenses has
// no filter/pagination).
//
// Dialogs are opened with an explicit `injector: this.injector` — MatDialog
// does NOT inherit the opener's injector by default.
@Component({
  selector: 'app-recurring-expenses-page',
  standalone: true,
  imports: [PageContainerComponent, AppCardComponent, RecurringExpenseListComponent, MatButtonModule, MatIconModule],
  providers: [RecurringExpenseStore],
  templateUrl: './recurring-expenses-page.component.html',
  styleUrl: './recurring-expenses-page.component.scss',
})
export class RecurringExpensesPageComponent implements OnInit {
  protected readonly store = inject(RecurringExpenseStore);
  protected readonly categoriesService = inject(CategoriesService);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly notification = inject(NotificationService);

  private previousDeletingId: string | null = null;

  constructor() {
    // Detects the *edge* where a delete just finished — same pattern as
    // GoalsPageComponent/CategoriesPageComponent.
    effect(() => {
      const deletingId = this.store.deletingId();
      const deleteError = this.store.deleteError();
      if (this.previousDeletingId && !deletingId) {
        if (deleteError) {
          this.notification.error(deleteError);
        } else {
          this.notification.success('Recurring expense deleted.');
        }
      }
      this.previousDeletingId = deletingId;
    });
  }

  ngOnInit(): void {
    this.store.load();
    this.categoriesService.load();
  }

  protected openCreateDialog(): void {
    this.openFormDialog({ mode: 'create' });
  }

  protected onEdit(recurringExpense: RecurringExpense): void {
    this.openFormDialog({ mode: 'edit', recurringExpense });
  }

  protected onDelete(recurringExpense: RecurringExpense): void {
    const data: ConfirmDialogData = {
      title: 'Delete recurring expense',
      message: `Delete "${recurringExpense.description}"? Past occurrences are kept; future ones will no longer be created. This can't be undone.`,
      confirmLabel: 'Delete',
      destructive: true,
    };

    this.dialog
      .open(ConfirmDialogComponent, { data })
      .afterClosed()
      .subscribe((confirmed) => {
        if (confirmed) {
          this.store.delete(recurringExpense.id);
        }
      });
  }

  private openFormDialog(data: RecurringExpenseFormDialogData): void {
    this.dialog.open(RecurringExpenseFormComponent, {
      data,
      injector: this.injector,
      width: '480px',
      maxWidth: '95vw',
    });
  }
}
