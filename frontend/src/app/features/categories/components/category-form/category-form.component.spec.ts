import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ApiError, Category } from '../../../../core/models';
import { NotificationService } from '../../../../core/services/notification.service';
import { CategoryStore } from '../../state/category.store';
import { CategoryFormComponent, CategoryFormDialogData } from './category-form.component';

class FakeCategoryStore {
  private readonly _saving = signal(false);
  private readonly _saveError = signal<ApiError | null>(null);
  readonly saving = this._saving.asReadonly();
  readonly saveError = this._saveError.asReadonly();

  readonly create = jasmine.createSpy('create').and.callFake(() => this._saving.set(true));
  readonly update = jasmine.createSpy('update').and.callFake(() => this._saving.set(true));

  resolve(error: ApiError | null): void {
    this._saveError.set(error);
    this._saving.set(false);
  }
}

describe('CategoryFormComponent', () => {
  let fixture: ComponentFixture<CategoryFormComponent>;
  let store: FakeCategoryStore;
  let dialogRef: jasmine.SpyObj<MatDialogRef<CategoryFormComponent, boolean>>;
  let notification: jasmine.SpyObj<NotificationService>;

  const editableCategory: Category = { id: 'cat-1', name: 'Food' };

  function setup(data: CategoryFormDialogData): void {
    store = new FakeCategoryStore();
    dialogRef = jasmine.createSpyObj('MatDialogRef', ['close']);
    notification = jasmine.createSpyObj('NotificationService', ['success', 'error']);

    TestBed.configureTestingModule({
      imports: [CategoryFormComponent],
      providers: [
        provideNoopAnimations(),
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: CategoryStore, useValue: store },
        { provide: NotificationService, useValue: notification },
      ],
    });

    fixture = TestBed.createComponent(CategoryFormComponent);
    fixture.detectChanges();
  }

  it('create mode starts with an empty, invalid form', () => {
    setup({ mode: 'create' });

    expect(fixture.componentInstance['form'].value.name).toBe('');
    expect(fixture.componentInstance['form'].invalid).toBe(true);
  });

  it('edit mode pre-populates the form with the category name', () => {
    setup({ mode: 'edit', category: editableCategory });

    expect(fixture.componentInstance['form'].value.name).toBe('Food');
  });

  it('does not submit an invalid (empty) form', () => {
    setup({ mode: 'create' });

    fixture.componentInstance['submit']();

    expect(store.create).not.toHaveBeenCalled();
  });

  it('rejects a name longer than 50 characters', () => {
    setup({ mode: 'create' });
    fixture.componentInstance['form'].setValue({ name: 'a'.repeat(51) });

    expect(fixture.componentInstance['form'].invalid).toBe(true);
    expect(fixture.componentInstance['form'].get('name')?.hasError('maxlength')).toBe(true);
  });

  it('calls create() with the trimmed form value', () => {
    setup({ mode: 'create' });
    fixture.componentInstance['form'].setValue({ name: 'Groceries' });

    fixture.componentInstance['submit']();

    expect(store.create).toHaveBeenCalledWith({ name: 'Groceries' });
  });

  it('calls update() with the category id in edit mode', () => {
    setup({ mode: 'edit', category: editableCategory });
    fixture.componentInstance['form'].setValue({ name: 'Groceries' });

    fixture.componentInstance['submit']();

    expect(store.update).toHaveBeenCalledWith('cat-1', { name: 'Groceries' });
  });

  it('closes the dialog and shows a success notification once the store finishes saving without error', () => {
    setup({ mode: 'create' });
    fixture.componentInstance['form'].setValue({ name: 'Groceries' });

    fixture.componentInstance['submit']();
    store.resolve(null);
    TestBed.flushEffects();

    expect(dialogRef.close).toHaveBeenCalledWith(true);
    expect(notification.success).toHaveBeenCalled();
  });

  it('maps a field-level server error (name) onto the matching control and keeps the dialog open', () => {
    setup({ mode: 'create' });
    fixture.componentInstance['form'].setValue({ name: 'Food' });

    fixture.componentInstance['submit']();
    store.resolve({
      status: 409,
      code: 'CATEGORY_ALREADY_EXISTS',
      message: 'A category with this name already exists.',
      field: 'name',
      friendlyMessage: 'Please check the information provided and try again.',
    });
    TestBed.flushEffects();

    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(fixture.componentInstance['form'].get('name')?.getError('server')).toBe(
      'A category with this name already exists.',
    );
    expect(notification.error).not.toHaveBeenCalled();
  });

  it('shows a notification for a server error without a matching field', () => {
    setup({ mode: 'create' });
    fixture.componentInstance['form'].setValue({ name: 'Groceries' });

    fixture.componentInstance['submit']();
    store.resolve({
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'boom',
      friendlyMessage: 'Something went wrong on our end. Please try again shortly.',
    });
    TestBed.flushEffects();

    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(notification.error).toHaveBeenCalledWith('Something went wrong on our end. Please try again shortly.');
  });

  it('cancel() closes the dialog with false', () => {
    setup({ mode: 'create' });
    fixture.componentInstance['cancel']();
    expect(dialogRef.close).toHaveBeenCalledWith(false);
  });
});
