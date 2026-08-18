import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AppCardComponent } from './app-card.component';

@Component({
  standalone: true,
  imports: [AppCardComponent],
  template: `
    <app-card [title]="title">
      <p class="projected">Card body</p>
    </app-card>
  `,
})
class HostComponent {
  title: string | undefined;
}

describe('AppCardComponent', () => {
  it('does not render a header when no title is provided', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('mat-card-header')).toBeNull();
  });

  it('renders the title when provided', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.title = 'Recent expenses';
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('mat-card-title')?.textContent).toContain('Recent expenses');
  });

  it('projects content into the card body', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.projected')?.textContent).toContain('Card body');
  });
});
