import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProjectionResult } from '../../../core/models';
import { FinancialSummaryCardComponent } from './financial-summary-card.component';

registerLocaleData(localePt);

describe('FinancialSummaryCardComponent', () => {
  let fixture: ComponentFixture<FinancialSummaryCardComponent>;

  const summary: ProjectionResult = {
    period: { month: 8, year: 2026 },
    monthlyIncome: 500000,
    investmentTarget: 50000,
    totalSpent: 100000,
    remainingBalance: 400000,
    projectedInvestment: 400000,
    categories: [],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FinancialSummaryCardComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(FinancialSummaryCardComponent);
  });

  it('shows the loading state when loading', () => {
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-loading-state')).toBeTruthy();
  });

  it('shows the error state and emits retry on click', () => {
    fixture.componentRef.setInput('loading', false);
    fixture.componentRef.setInput('error', 'Something went wrong.');
    fixture.detectChanges();

    const retrySpy = jasmine.createSpy('retry');
    fixture.componentInstance.retry.subscribe(retrySpy);

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('app-error-state button');
    button.click();

    expect(retrySpy).toHaveBeenCalled();
  });

  it('renders the financial figures when data is present', () => {
    fixture.componentRef.setInput('loading', false);
    fixture.componentRef.setInput('data', summary);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('5.000,00'); // monthlyIncome, 500000 cents
    expect(text).toContain('1.000,00'); // totalSpent, 100000 cents
    expect(text).toContain('4.000,00'); // remainingBalance / projectedInvestment, 400000 cents
  });
});
