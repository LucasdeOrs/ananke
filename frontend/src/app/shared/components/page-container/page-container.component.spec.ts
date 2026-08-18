import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PageContainerComponent } from './page-container.component';

@Component({
  standalone: true,
  imports: [PageContainerComponent],
  template: `
    <app-page-container [title]="title" [subtitle]="subtitle">
      <button pageActions>Add</button>
      <p class="body-content">Body content</p>
    </app-page-container>
  `,
})
class HostComponent {
  title = 'Expenses';
  subtitle: string | undefined = 'Track your spending';
}

describe('PageContainerComponent', () => {
  it('renders the title and subtitle', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement;
    expect(el.querySelector('.page-container__title').textContent).toContain('Expenses');
    expect(el.querySelector('.page-container__subtitle').textContent).toContain('Track your spending');
  });

  it('omits the subtitle element when none is provided', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.subtitle = undefined;
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.page-container__subtitle')).toBeNull();
  });

  it('projects default content into the body', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.body-content')?.textContent).toContain('Body content');
  });

  it('projects pageActions content into the actions slot', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    const actionsSlot = fixture.nativeElement.querySelector('.page-container__actions');
    expect(actionsSlot.querySelector('button')?.textContent).toContain('Add');
  });
});
