import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { Category } from '../../../../core/models';
import { CategoriesService } from '../../../../core/services/categories.service';
import { SimulationFormComponent } from './simulation-form.component';

describe('SimulationFormComponent', () => {
  let fixture: ComponentFixture<SimulationFormComponent>;

  const categories: Category[] = [{ id: 'cat-1', name: 'Shopping' }];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SimulationFormComponent],
      providers: [
        provideNoopAnimations(),
        {
          provide: CategoriesService,
          useValue: { categories: signal(categories).asReadonly(), loading: signal(false).asReadonly() },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SimulationFormComponent);
    fixture.detectChanges();
  });

  it('starts invalid (amount is required)', () => {
    expect(fixture.componentInstance['form'].invalid).toBe(true);
  });

  it('rejects a zero or negative amount', () => {
    fixture.componentInstance['form'].patchValue({ amount: 0 });
    expect(fixture.componentInstance['form'].get('amount')?.hasError('min')).toBe(true);

    fixture.componentInstance['form'].patchValue({ amount: -5 });
    expect(fixture.componentInstance['form'].get('amount')?.hasError('min')).toBe(true);
  });

  it('does not emit simulate when the form is invalid', () => {
    const simulateSpy = jasmine.createSpy('simulate');
    fixture.componentInstance.simulate.subscribe(simulateSpy);

    fixture.componentInstance['submit']();

    expect(simulateSpy).not.toHaveBeenCalled();
  });

  it('emits simulate with amount converted from reais to integer cents', () => {
    const simulateSpy = jasmine.createSpy('simulate');
    fixture.componentInstance.simulate.subscribe(simulateSpy);

    fixture.componentInstance['form'].patchValue({ amount: 250.5, description: 'New headphones', categoryId: 'cat-1' });
    fixture.componentInstance['submit']();

    expect(simulateSpy).toHaveBeenCalledWith({ amount: 25050, description: 'New headphones', categoryId: 'cat-1' });
  });

  it('omits description/categoryId from the payload when left empty', () => {
    const simulateSpy = jasmine.createSpy('simulate');
    fixture.componentInstance.simulate.subscribe(simulateSpy);

    fixture.componentInstance['form'].patchValue({ amount: 100 });
    fixture.componentInstance['submit']();

    expect(simulateSpy).toHaveBeenCalledWith({ amount: 10000, description: undefined, categoryId: undefined });
  });

  it('disables the submit button while loading', () => {
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button[type="submit"]');
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain('Simulating');
  });

  it('maps a categoryId field error onto the category control', () => {
    fixture.componentRef.setInput('error', {
      status: 404,
      code: 'CATEGORY_NOT_FOUND',
      message: 'The specified category does not exist.',
      field: 'categoryId',
      friendlyMessage: "We couldn't find what you were looking for.",
    });
    fixture.detectChanges();

    expect(fixture.componentInstance['form'].get('categoryId')?.getError('server')).toBe(
      'The specified category does not exist.',
    );
  });

  it('does not touch any control for a fieldless error', () => {
    fixture.componentRef.setInput('error', {
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'amount must be a positive number',
      friendlyMessage: 'Please check the information provided and try again.',
    });
    fixture.detectChanges();

    expect(fixture.componentInstance['form'].get('amount')?.hasError('server')).toBe(false);
    expect(fixture.componentInstance['form'].get('categoryId')?.hasError('server')).toBe(false);
  });
});
