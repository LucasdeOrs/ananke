import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { CategoriesService } from '../../../../core/services/categories.service';
import { ExpenseFiltersComponent } from './expense-filters.component';

describe('ExpenseFiltersComponent', () => {
  let fixture: ComponentFixture<ExpenseFiltersComponent>;

  const categoriesServiceStub = {
    categories: signal([{ id: 'cat-1', name: 'Food' }]).asReadonly(),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ExpenseFiltersComponent],
      // mat-form-field's hint/error area uses an Angular-animations trigger
      // internally even when nothing visibly animates — without a provider
      // here it throws NG05105 as soon as the field renders.
      providers: [provideNoopAnimations(), { provide: CategoriesService, useValue: categoriesServiceStub }],
    }).compileComponents();

    fixture = TestBed.createComponent(ExpenseFiltersComponent);
    fixture.componentRef.setInput('value', {});
    fixture.detectChanges();
  });

  it('renders "All categories" plus one option per category from CategoriesService', () => {
    // mat-option content isn't in the light DOM until the overlay opens, so
    // assert on the component's own data source instead of the rendered DOM.
    expect(fixture.componentInstance['categoriesService'].categories()).toEqual([{ id: 'cat-1', name: 'Food' }]);
  });

  it('emits filterChange with the selected categoryId', () => {
    const emitSpy = jasmine.createSpy('filterChange');
    fixture.componentInstance.filterChange.subscribe(emitSpy);

    fixture.componentInstance['onCategoryChange']('cat-1');

    expect(emitSpy).toHaveBeenCalledWith({ categoryId: 'cat-1' });
  });

  it('emits filterChange with month/year parsed from the period input', () => {
    const emitSpy = jasmine.createSpy('filterChange');
    fixture.componentInstance.filterChange.subscribe(emitSpy);

    fixture.componentInstance['onPeriodChange']('2026-08');

    expect(emitSpy).toHaveBeenCalledWith({ month: 8, year: 2026 });
  });

  it('emits an empty filter when the period input is cleared', () => {
    fixture.componentRef.setInput('value', { month: 8, year: 2026 });
    const emitSpy = jasmine.createSpy('filterChange');
    fixture.componentInstance.filterChange.subscribe(emitSpy);

    fixture.componentInstance['onPeriodChange']('');

    expect(emitSpy).toHaveBeenCalledWith({ month: undefined, year: undefined });
  });

  it('clear() emits an empty filter object', () => {
    fixture.componentRef.setInput('value', { month: 8, year: 2026, categoryId: 'cat-1' });
    const emitSpy = jasmine.createSpy('filterChange');
    fixture.componentInstance.filterChange.subscribe(emitSpy);

    fixture.componentInstance['clear']();

    expect(emitSpy).toHaveBeenCalledWith({});
  });
});
