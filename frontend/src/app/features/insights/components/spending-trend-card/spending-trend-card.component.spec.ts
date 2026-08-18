import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SpendingTrend } from '../../../../core/models';
import { SpendingTrendCardComponent } from './spending-trend-card.component';

registerLocaleData(localePt);

describe('SpendingTrendCardComponent', () => {
  let fixture: ComponentFixture<SpendingTrendCardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [SpendingTrendCardComponent] }).compileComponents();
    fixture = TestBed.createComponent(SpendingTrendCardComponent);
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

  it('shows an upward trend in the "up" direction when spending increased', () => {
    const trend: SpendingTrend = { currentTotal: 50000, previousTotal: 40000, changeAmount: 10000, changePercent: 25, byCategory: [] };
    fixture.componentRef.setInput('totalSpent', 50000);
    fixture.componentRef.setInput('trend', trend);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('500,00');
    expect(text).toContain('+25%');
    expect(fixture.nativeElement.querySelector('.spending-trend-card__trend--up')).toBeTruthy();
  });

  it('shows a downward trend in the "down" direction when spending decreased', () => {
    const trend: SpendingTrend = { currentTotal: 30000, previousTotal: 40000, changeAmount: -10000, changePercent: -25, byCategory: [] };
    fixture.componentRef.setInput('totalSpent', 30000);
    fixture.componentRef.setInput('trend', trend);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.spending-trend-card__trend--down')).toBeTruthy();
  });

  it('shows a "no baseline" message instead of a percentage when changePercent is null', () => {
    const trend: SpendingTrend = { currentTotal: 5000, previousTotal: 0, changeAmount: 5000, changePercent: null, byCategory: [] };
    fixture.componentRef.setInput('totalSpent', 5000);
    fixture.componentRef.setInput('trend', trend);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('No spending in the previous period');
    expect(text).not.toContain('%');
  });
});
