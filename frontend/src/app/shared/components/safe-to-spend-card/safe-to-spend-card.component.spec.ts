import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SafeToSpendResult } from '../../../core/models';
import { SafeToSpendCardComponent } from './safe-to-spend-card.component';

registerLocaleData(localePt);

describe('SafeToSpendCardComponent', () => {
  let fixture: ComponentFixture<SafeToSpendCardComponent>;

  const result: SafeToSpendResult = {
    period: { month: 8, year: 2026 },
    safeSpendingLimit: 350000,
    projectedInvestment: 400000,
    projectedBalance: 400000,
    confidence: 'high',
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [SafeToSpendCardComponent] }).compileComponents();
    fixture = TestBed.createComponent(SafeToSpendCardComponent);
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

  it('renders the safe-to-spend figures and confidence level', () => {
    fixture.componentRef.setInput('data', result);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('3.500,00'); // safeSpendingLimit
    expect(text).toContain('4.000,00'); // projectedInvestment / projectedBalance
    expect(text.toLowerCase()).toContain('high confidence');
  });
});
