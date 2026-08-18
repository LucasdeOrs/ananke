import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BudgetHealthSummary } from '../../../../core/models';
import { BudgetHealthCardComponent } from './budget-health-card.component';

registerLocaleData(localePt);

describe('BudgetHealthCardComponent', () => {
  let fixture: ComponentFixture<BudgetHealthCardComponent>;

  const health: BudgetHealthSummary = {
    totalBudgets: 3,
    withinLimitCount: 1,
    approachingLimitCount: 1,
    exceededCount: 1,
    totalBudgeted: 90000,
    totalConsumed: 75000,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [BudgetHealthCardComponent] }).compileComponents();
    fixture = TestBed.createComponent(BudgetHealthCardComponent);
  });

  it('shows the loading state when loading', () => {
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

  it('shows the empty state when there are no budgets configured', () => {
    fixture.componentRef.setInput('health', { totalBudgets: 0, withinLimitCount: 0, approachingLimitCount: 0, exceededCount: 0, totalBudgeted: 0, totalConsumed: 0 });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-empty-state')).toBeTruthy();
  });

  it('renders the three counts and the totals line', () => {
    fixture.componentRef.setInput('health', health);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Within limit');
    expect(text).toContain('Approaching');
    expect(text).toContain('Exceeded');
    expect(text).toContain('750,00');
    expect(text).toContain('900,00');
  });
});
