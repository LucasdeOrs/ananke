import { TestBed } from '@angular/core/testing';
import { ErrorStateComponent } from './error-state.component';

describe('ErrorStateComponent', () => {
  function create() {
    const fixture = TestBed.createComponent(ErrorStateComponent);
    fixture.componentRef.setInput('message', 'Something went wrong on our end.');
    return fixture;
  }

  it('renders the message', () => {
    const fixture = create();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.error-state__message').textContent).toContain(
      'Something went wrong',
    );
  });

  it('does not render a retry button by default', () => {
    const fixture = create();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });

  it('renders a retry button and emits retry() when retryable is true', () => {
    const fixture = create();
    fixture.componentRef.setInput('retryable', true);
    fixture.detectChanges();

    const emitted = jasmine.createSpy('retry');
    fixture.componentInstance.retry.subscribe(emitted);

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    expect(button).not.toBeNull();
    button.click();

    expect(emitted).toHaveBeenCalled();
  });
});
