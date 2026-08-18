import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Goal } from '../../../../core/models';
import { GoalListComponent } from './goal-list.component';

registerLocaleData(localePt);

describe('GoalListComponent', () => {
  let fixture: ComponentFixture<GoalListComponent>;

  const goals: Goal[] = [
    { id: 'goal-1', type: 'vacation', targetAmount: 200000, planningMonth: 8, planningYear: 2026 },
    { id: 'goal-2', type: 'investment', targetAmount: 100000, planningMonth: 8, planningYear: 2026 },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [GoalListComponent] }).compileComponents();
    fixture = TestBed.createComponent(GoalListComponent);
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
    fixture.componentRef.setInput('goals', []);
    fixture.detectChanges();

    const createSpy = jasmine.createSpy('create');
    fixture.componentInstance.create.subscribe(createSpy);

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('app-empty-state button');
    button.click();

    expect(createSpy).toHaveBeenCalled();
  });

  it('renders one row per goal with type and formatted target amount', () => {
    fixture.componentRef.setInput('goals', goals);
    fixture.detectChanges();

    const rows = fixture.nativeElement.querySelectorAll('.goal-list__row');
    expect(rows.length).toBe(2);
    expect(rows[0].textContent).toContain('vacation');
    expect(rows[0].textContent).toContain('2.000,00');
    expect(rows[1].textContent).toContain('investment');
    expect(rows[1].textContent).toContain('1.000,00');
  });

  it('emits edit with the clicked goal', () => {
    fixture.componentRef.setInput('goals', goals);
    fixture.detectChanges();

    const editSpy = jasmine.createSpy('edit');
    fixture.componentInstance.edit.subscribe(editSpy);

    const editButton: HTMLButtonElement = fixture.nativeElement.querySelector('button[aria-label="Edit goal"]');
    editButton.click();

    expect(editSpy).toHaveBeenCalledWith(goals[0]);
  });

  it('emits delete with the clicked goal', () => {
    fixture.componentRef.setInput('goals', goals);
    fixture.detectChanges();

    const deleteSpy = jasmine.createSpy('delete');
    fixture.componentInstance.delete.subscribe(deleteSpy);

    const deleteButton: HTMLButtonElement = fixture.nativeElement.querySelector('button[aria-label="Delete goal"]');
    deleteButton.click();

    expect(deleteSpy).toHaveBeenCalledWith(goals[0]);
  });

  it('disables the row actions for the goal currently being deleted', () => {
    fixture.componentRef.setInput('goals', goals);
    fixture.componentRef.setInput('deletingId', 'goal-1');
    fixture.detectChanges();

    const buttons: NodeListOf<HTMLButtonElement> = fixture.nativeElement.querySelectorAll(
      '.goal-list__row--deleting button',
    );
    expect(buttons.length).toBe(2);
    buttons.forEach((button) => expect(button.disabled).toBe(true));
  });
});
