import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SimulationResult } from '../../../../core/models';
import { SimulationResultComponent } from './simulation-result.component';

registerLocaleData(localePt);

describe('SimulationResultComponent', () => {
  let fixture: ComponentFixture<SimulationResultComponent>;

  const baseResult: SimulationResult = {
    amount: 25000,
    description: 'New headphones',
    categoryId: 'cat-1',
    affordable: true,
    before: { totalSpent: 20000, remainingBalance: 480000, projectedInvestment: 480000, safeSpendingLimit: 380000 },
    after: { totalSpent: 45000, remainingBalance: 455000, projectedInvestment: 455000, safeSpendingLimit: 355000 },
    projectedBudget: {
      categoryId: 'cat-1',
      limitAmount: 40000,
      consumedBefore: 20000,
      consumedAfter: 45000,
      remainingBefore: 20000,
      remainingAfter: -5000,
      utilizationBefore: 50,
      utilizationAfter: 112.5,
      statusBefore: 'within_limit',
      statusAfter: 'exceeded',
      willExceed: true,
    },
    projectedInvestment: 455000,
    projectedGoals: {
      investmentTarget: 100000,
      projectedInvestmentBefore: 480000,
      projectedInvestmentAfter: 455000,
      goalShortfall: 0,
      goalPreserved: true,
    },
    financialImpact: { balanceChange: -25000, investmentChange: -25000, budgetUtilizationChange: 62.5 },
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [SimulationResultComponent] });
  });

  // Creates a fresh fixture each call — safe to call more than once per
  // test (unlike configureTestingModule, which TestBed only allows once).
  function render(result: SimulationResult): void {
    fixture = TestBed.createComponent(SimulationResultComponent);
    fixture.componentRef.setInput('result', result);
    fixture.detectChanges();
  }

  it('renders affordable and goalPreserved as two independent indicators', () => {
    render({
      ...baseResult,
      affordable: true,
      projectedGoals: { ...baseResult.projectedGoals, goalPreserved: false },
    });

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Affordable');
    expect(text).not.toContain('Not affordable');
    expect(text).toContain('Investment goal at risk');

    const verdicts: NodeListOf<HTMLElement> = fixture.nativeElement.querySelectorAll('.simulation-result__verdict');
    expect(verdicts.length).toBe(2);
    expect(verdicts[0].classList).toContain('simulation-result__verdict--positive');
    expect(verdicts[1].classList).toContain('simulation-result__verdict--negative');
  });

  it('renders the before/after financial state with money formatting', () => {
    render(baseResult);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('200,00'); // before.totalSpent
    expect(text).toContain('450,00'); // after.totalSpent
  });

  it('renders the budget impact section, with a single progress bar reflecting the AFTER state', () => {
    render(baseResult);

    const bars = fixture.nativeElement.querySelectorAll('mat-progress-bar');
    expect(bars.length).toBe(1); // one bar, not before+after

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Will exceed limit');
    expect(text).toContain('within_limit');
    expect(text).toContain('exceeded');
  });

  it('omits the budget impact section entirely when projectedBudget is null', () => {
    render({ ...baseResult, projectedBudget: null });

    expect(fixture.nativeElement.querySelector('mat-progress-bar')).toBeFalsy();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).not.toContain('Budget Impact');
  });

  it('renders financial impact figures', () => {
    render(baseResult);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Financial Impact');
    expect(text).toContain('Budget Utilization Change');
    expect(text).toContain('62.5%');
  });

  it('only shows the goal shortfall row when it is greater than zero', () => {
    render(baseResult); // goalShortfall: 0
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Shortfall');

    render({ ...baseResult, projectedGoals: { ...baseResult.projectedGoals, goalShortfall: 15000 } });
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Shortfall');
  });
});
