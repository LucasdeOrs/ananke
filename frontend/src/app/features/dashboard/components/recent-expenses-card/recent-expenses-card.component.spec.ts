import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Expense } from '../../../../core/models';
import { RecentExpensesCardComponent } from './recent-expenses-card.component';

registerLocaleData(localePt);

describe('RecentExpensesCardComponent', () => {
  let fixture: ComponentFixture<RecentExpensesCardComponent>;

  const expenses: Expense[] = [
    {
      id: 'exp-1',
      description: 'Coffee',
      amount: 1500,
      categoryId: 'cat-1',
      merchant: 'Starbucks',
      occurredAt: '2026-08-05T00:00:00Z',
      createdAt: '2026-08-05T00:00:00Z',
      updatedAt: '2026-08-05T00:00:00Z',
    },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RecentExpensesCardComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(RecentExpensesCardComponent);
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

  it('shows the empty state when there are no expenses', () => {
    fixture.componentRef.setInput('data', []);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-empty-state')).toBeTruthy();
  });

  it('renders description, merchant, amount and date for each expense', () => {
    fixture.componentRef.setInput('data', expenses);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Coffee');
    expect(text).toContain('Starbucks');
    expect(text).toContain('15,00');
    expect(text).toContain('05/08/2026');
  });
});
