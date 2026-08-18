import { TestBed } from '@angular/core/testing';
import { EmptyStateComponent } from './empty-state.component';

describe('EmptyStateComponent', () => {
  function create() {
    const fixture = TestBed.createComponent(EmptyStateComponent);
    fixture.componentRef.setInput('title', 'No expenses yet');
    return fixture;
  }

  it('renders the title and icon', () => {
    const fixture = create();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.empty-state__title').textContent).toContain('No expenses yet');
    expect(fixture.nativeElement.querySelector('mat-icon').textContent).toContain('inbox');
  });

  it('renders a custom icon when provided', () => {
    const fixture = create();
    fixture.componentRef.setInput('icon', 'receipt_long');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('mat-icon').textContent).toContain('receipt_long');
  });

  it('does not render a description or action button by default', () => {
    const fixture = create();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.empty-state__description')).toBeNull();
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });

  it('renders the description when provided', () => {
    const fixture = create();
    fixture.componentRef.setInput('description', 'Register your first expense to get started.');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.empty-state__description')?.textContent).toContain(
      'Register your first expense',
    );
  });

  it('renders the action button and emits action() when clicked', () => {
    const fixture = create();
    fixture.componentRef.setInput('actionLabel', 'Add expense');
    fixture.detectChanges();

    const emitted = jasmine.createSpy('action');
    fixture.componentInstance.action.subscribe(emitted);

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    expect(button.textContent).toContain('Add expense');
    button.click();

    expect(emitted).toHaveBeenCalled();
  });
});
