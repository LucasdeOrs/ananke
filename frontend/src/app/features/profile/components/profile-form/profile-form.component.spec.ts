import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { FinancialProfile } from '../../../../core/models';
import { ProfileFormComponent } from './profile-form.component';

describe('ProfileFormComponent', () => {
  let fixture: ComponentFixture<ProfileFormComponent>;

  const profile: FinancialProfile = {
    monthlyIncome: 500000,
    investmentGoal: 100000,
    currency: 'BRL',
    timezone: 'America/Sao_Paulo',
    updatedAt: '2026-08-01T00:00:00Z',
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProfileFormComponent],
      providers: [provideNoopAnimations()],
    }).compileComponents();

    fixture = TestBed.createComponent(ProfileFormComponent);
  });

  it('populates the form from the profile input, converting cents to reais', () => {
    fixture.componentRef.setInput('profile', profile);
    fixture.detectChanges();

    expect(fixture.componentInstance['form'].value).toEqual({
      monthlyIncome: 5000,
      investmentGoal: 1000,
      currency: 'BRL',
      timezone: 'America/Sao_Paulo',
    });
  });

  it('treats zero as a valid value for monthlyIncome and investmentGoal', () => {
    fixture.componentRef.setInput('profile', { ...profile, monthlyIncome: 0, investmentGoal: 0 });
    fixture.detectChanges();

    expect(fixture.componentInstance['form'].get('monthlyIncome')?.valid).toBe(true);
    expect(fixture.componentInstance['form'].get('investmentGoal')?.valid).toBe(true);
  });

  it('rejects a negative monthlyIncome/investmentGoal', () => {
    fixture.detectChanges();
    fixture.componentInstance['form'].patchValue({ monthlyIncome: -1, investmentGoal: -1 });

    expect(fixture.componentInstance['form'].get('monthlyIncome')?.hasError('min')).toBe(true);
    expect(fixture.componentInstance['form'].get('investmentGoal')?.hasError('min')).toBe(true);
  });

  it('does not emit save when the form is invalid', () => {
    fixture.detectChanges();
    const saveSpy = jasmine.createSpy('save');
    fixture.componentInstance.save.subscribe(saveSpy);

    fixture.componentInstance['submit']();

    expect(saveSpy).not.toHaveBeenCalled();
  });

  it('emits save with reais converted back to integer cents', () => {
    fixture.componentRef.setInput('profile', profile);
    fixture.detectChanges();

    const saveSpy = jasmine.createSpy('save');
    fixture.componentInstance.save.subscribe(saveSpy);

    fixture.componentInstance['form'].patchValue({ monthlyIncome: 6000.5, investmentGoal: 1500 });
    fixture.componentInstance['submit']();

    expect(saveSpy).toHaveBeenCalledWith({
      monthlyIncome: 600050,
      investmentGoal: 150000,
      currency: 'BRL',
      timezone: 'America/Sao_Paulo',
    });
  });

  it('disables the submit button while saving', () => {
    fixture.componentRef.setInput('profile', profile);
    fixture.componentRef.setInput('saving', true);
    fixture.detectChanges();

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button[type="submit"]');
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain('Saving');
  });

  it('maps a field-level server error onto the matching control', () => {
    fixture.componentRef.setInput('profile', profile);
    fixture.detectChanges();

    fixture.componentRef.setInput('saveError', {
      status: 422,
      code: 'INVALID_CURRENCY',
      message: 'currency must be a non-empty string of at most 10 characters.',
      field: 'currency',
      friendlyMessage: 'Please check the information provided and try again.',
    });
    fixture.detectChanges();

    expect(fixture.componentInstance['form'].get('currency')?.getError('server')).toBe(
      'currency must be a non-empty string of at most 10 characters.',
    );
  });

  it('does not touch any control when the server error has no field (e.g. a bare VALIDATION_ERROR)', () => {
    fixture.componentRef.setInput('profile', profile);
    fixture.detectChanges();

    fixture.componentRef.setInput('saveError', {
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'monthlyIncome must not be less than 0',
      friendlyMessage: 'Please check the information provided and try again.',
    });
    fixture.detectChanges();

    expect(fixture.componentInstance['form'].get('monthlyIncome')?.hasError('server')).toBe(false);
  });
});
