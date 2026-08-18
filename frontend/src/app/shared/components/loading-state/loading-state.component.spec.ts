import { TestBed } from '@angular/core/testing';
import { LoadingStateComponent } from './loading-state.component';

describe('LoadingStateComponent', () => {
  it('renders a spinner', () => {
    const fixture = TestBed.createComponent(LoadingStateComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('mat-spinner')).not.toBeNull();
  });

  it('does not render a message by default', () => {
    const fixture = TestBed.createComponent(LoadingStateComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.loading-state__message')).toBeNull();
  });

  it('renders the message when provided', () => {
    const fixture = TestBed.createComponent(LoadingStateComponent);
    fixture.componentRef.setInput('message', 'Loading expenses…');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.loading-state__message')?.textContent).toContain(
      'Loading expenses…',
    );
  });

  it('defaults to the medium spinner size', () => {
    const fixture = TestBed.createComponent(LoadingStateComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.diameter()).toBe(40);
  });

  it('uses a smaller diameter for size="small"', () => {
    const fixture = TestBed.createComponent(LoadingStateComponent);
    fixture.componentRef.setInput('size', 'small');
    fixture.detectChanges();

    expect(fixture.componentInstance.diameter()).toBe(24);
  });
});
