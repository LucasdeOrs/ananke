import { Component, Injector, OnInit, effect, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { Category } from '../../../core/models';
import { NotificationService } from '../../../core/services/notification.service';
import { AppCardComponent } from '../../../shared/components/app-card/app-card.component';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { PageContainerComponent } from '../../../shared/components/page-container/page-container.component';
import { CategoryFormComponent, CategoryFormDialogData } from '../components/category-form/category-form.component';
import { CategoryListComponent } from '../components/category-list/category-list.component';
import { CategoryStore } from '../state/category.store';

// Orchestrator only — provides the feature-scoped CategoryStore, wires the
// list/dialogs together, decides when to show a notification. No HTTP, no
// formatting/calculation logic of its own. Same structure as
// ExpensesPageComponent, minus filters (Category has no filter concept).
//
// Dialogs are opened with an explicit `injector: this.injector` — MatDialog
// does NOT inherit the opener's injector by default, so without this
// CategoryFormComponent's `inject(CategoryStore)` would resolve a
// *different* instance instead of this page's.
@Component({
  selector: 'app-categories-page',
  standalone: true,
  imports: [PageContainerComponent, AppCardComponent, CategoryListComponent, MatButtonModule, MatIconModule],
  providers: [CategoryStore],
  templateUrl: './categories-page.component.html',
  styleUrl: './categories-page.component.scss',
})
export class CategoriesPageComponent implements OnInit {
  protected readonly store = inject(CategoryStore);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly notification = inject(NotificationService);

  private previousDeletingId: string | null = null;

  constructor() {
    // Detects the *edge* where a delete just finished (was deleting
    // something, now isn't) — fires exactly once per delete, regardless of
    // outcome, same pattern as ExpensesPageComponent. `deleteError.message`
    // (not `friendlyMessage`) is shown directly — CATEGORY_IN_USE and
    // CATEGORY_IS_DEFAULT need visibly different text, and every
    // DomainException message in this backend is already written as clear,
    // user-facing text (same convention already relied on here).
    effect(() => {
      const deletingId = this.store.deletingId();
      const deleteError = this.store.deleteError();
      if (this.previousDeletingId && !deletingId) {
        if (deleteError) {
          this.notification.error(deleteError.message);
        } else {
          this.notification.success('Category deleted.');
        }
      }
      this.previousDeletingId = deletingId;
    });
  }

  ngOnInit(): void {
    this.store.load();
  }

  protected openCreateDialog(): void {
    this.openFormDialog({ mode: 'create' });
  }

  protected onEdit(category: Category): void {
    this.openFormDialog({ mode: 'edit', category });
  }

  protected onDelete(category: Category): void {
    const data: ConfirmDialogData = {
      title: 'Delete category',
      message: `Delete "${category.name}"? This can't be undone.`,
      confirmLabel: 'Delete',
      destructive: true,
    };

    this.dialog
      .open(ConfirmDialogComponent, { data })
      .afterClosed()
      .subscribe((confirmed) => {
        if (confirmed) {
          this.store.delete(category.id);
        }
      });
  }

  private openFormDialog(data: CategoryFormDialogData): void {
    this.dialog.open(CategoryFormComponent, {
      data,
      injector: this.injector,
      width: '480px',
      maxWidth: '95vw',
    });
  }
}
