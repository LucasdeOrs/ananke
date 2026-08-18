import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Category } from '../../../../core/models';
import { CategoryListComponent } from './category-list.component';

describe('CategoryListComponent', () => {
  let fixture: ComponentFixture<CategoryListComponent>;

  const categories: Category[] = [
    { id: 'cat-1', name: 'Food' },
    { id: 'cat-2', name: 'Groceries' },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CategoryListComponent] }).compileComponents();
    fixture = TestBed.createComponent(CategoryListComponent);
  });

  it('shows the loading state when loading and empty', () => {
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-loading-state')).toBeTruthy();
  });

  it('shows the error state and emits retry on click', () => {
    fixture.componentRef.setInput('error', 'Something went wrong.');
    fixture.detectChanges();

    const retrySpy = jasmine.createSpy('retry');
    fixture.componentInstance.retry.subscribe(retrySpy);

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('app-error-state button');
    button.click();

    expect(retrySpy).toHaveBeenCalled();
  });

  it('shows the empty state and emits create on click', () => {
    fixture.componentRef.setInput('categories', []);
    fixture.detectChanges();

    const createSpy = jasmine.createSpy('create');
    fixture.componentInstance.create.subscribe(createSpy);

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('app-empty-state button');
    button.click();

    expect(createSpy).toHaveBeenCalled();
  });

  it('renders one row per category with its name', () => {
    fixture.componentRef.setInput('categories', categories);
    fixture.detectChanges();

    const rows = fixture.nativeElement.querySelectorAll('.category-list__row');
    expect(rows.length).toBe(2);
    expect(rows[0].textContent).toContain('Food');
    expect(rows[1].textContent).toContain('Groceries');
  });

  it('emits edit with the clicked category', () => {
    fixture.componentRef.setInput('categories', categories);
    fixture.detectChanges();

    const editSpy = jasmine.createSpy('edit');
    fixture.componentInstance.edit.subscribe(editSpy);

    const editButton: HTMLButtonElement = fixture.nativeElement.querySelector('button[aria-label="Edit category"]');
    editButton.click();

    expect(editSpy).toHaveBeenCalledWith(categories[0]);
  });

  it('emits delete with the clicked category', () => {
    fixture.componentRef.setInput('categories', categories);
    fixture.detectChanges();

    const deleteSpy = jasmine.createSpy('delete');
    fixture.componentInstance.delete.subscribe(deleteSpy);

    const deleteButton: HTMLButtonElement = fixture.nativeElement.querySelector('button[aria-label="Delete category"]');
    deleteButton.click();

    expect(deleteSpy).toHaveBeenCalledWith(categories[0]);
  });

  it('disables the row actions for the category currently being deleted', () => {
    fixture.componentRef.setInput('categories', categories);
    fixture.componentRef.setInput('deletingId', 'cat-1');
    fixture.detectChanges();

    const buttons: NodeListOf<HTMLButtonElement> = fixture.nativeElement.querySelectorAll(
      '.category-list__row--deleting button',
    );
    expect(buttons.length).toBe(2);
    buttons.forEach((button) => expect(button.disabled).toBe(true));
  });
});
