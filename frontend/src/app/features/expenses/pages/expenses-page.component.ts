import { Component, Injector, OnInit, computed, effect, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { Expense } from '../../../core/models';
import { CategoriesService } from '../../../core/services/categories.service';
import { NotificationService } from '../../../core/services/notification.service';
import { AppCardComponent } from '../../../shared/components/app-card/app-card.component';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { PageContainerComponent } from '../../../shared/components/page-container/page-container.component';
import { ExpenseFiltersComponent, ExpenseFilterValue } from '../components/expense-filters/expense-filters.component';
import { ExpenseFormComponent, ExpenseFormDialogData } from '../components/expense-form/expense-form.component';
import { ExpenseListComponent } from '../components/expense-list/expense-list.component';
import { ExpenseStore } from '../state/expense.store';

// Orchestrator only — provides the feature-scoped ExpenseStore, wires
// filters/list/dialogs together, decides when to show a notification. No
// HTTP, no formatting/calculation logic of its own.
//
// Dialogs are opened with an explicit `injector: this.injector` — MatDialog
// does NOT inherit the opener's injector by default (verified against
// MatDialogConfig.injector's docs), so without this ExpenseFormComponent's
// `inject(ExpenseStore)` would resolve to a *different* instance (or throw)
// instead of this page's.
@Component({
  selector: 'app-expenses-page',
  standalone: true,
  imports: [
    PageContainerComponent,
    AppCardComponent,
    ExpenseFiltersComponent,
    ExpenseListComponent,
    MatButtonModule,
    MatIconModule,
  ],
  providers: [ExpenseStore],
  templateUrl: './expenses-page.component.html',
  styleUrl: './expenses-page.component.scss',
})
export class ExpensesPageComponent implements OnInit {
  protected readonly store = inject(ExpenseStore);
  protected readonly categoriesService = inject(CategoriesService);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly notification = inject(NotificationService);

  protected readonly filterValue = computed<ExpenseFilterValue>(() => {
    const { month, year, categoryId } = this.store.filter();
    return { month, year, categoryId };
  });

  private previousDeletingId: string | null = null;

  constructor() {
    // Detects the *edge* where a delete just finished (was deleting
    // something, now isn't) — fires exactly once per delete, regardless of
    // outcome, using the previous value to tell "just finished" apart from
    // "never started"/"already idle".
    effect(() => {
      const deletingId = this.store.deletingId();
      const deleteError = this.store.deleteError();
      if (this.previousDeletingId && !deletingId) {
        if (deleteError) {
          this.notification.error(deleteError);
        } else {
          this.notification.success('Expense deleted.');
        }
      }
      this.previousDeletingId = deletingId;
    });
  }

  ngOnInit(): void {
    const now = new Date();
    this.store.load({ month: now.getMonth() + 1, year: now.getFullYear() });
    this.categoriesService.load();
  }

  protected onFilterChange(filter: ExpenseFilterValue): void {
    this.store.load(filter);
  }

  protected openCreateDialog(): void {
    this.openFormDialog({ mode: 'create' });
  }

  protected onEdit(expense: Expense): void {
    this.openFormDialog({ mode: 'edit', expense });
  }

  protected onDelete(expense: Expense): void {
    const data: ConfirmDialogData = {
      title: 'Delete expense',
      message: `Delete "${expense.description}"? This can't be undone.`,
      confirmLabel: 'Delete',
      destructive: true,
    };

    this.dialog
      .open(ConfirmDialogComponent, { data })
      .afterClosed()
      .subscribe((confirmed) => {
        if (confirmed) {
          this.store.delete(expense.id);
        }
      });
  }

  private openFormDialog(data: ExpenseFormDialogData): void {
    this.dialog.open(ExpenseFormComponent, {
      data,
      injector: this.injector,
      width: '480px',
      maxWidth: '95vw',
    });
  }
}
