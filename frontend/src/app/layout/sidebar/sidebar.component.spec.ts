import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { NAVIGATION_ITEMS } from '../../core/config/navigation.config';
import { SidebarComponent } from './sidebar.component';

@Component({ standalone: true, template: '' })
class DummyPageComponent {}

describe('SidebarComponent', () => {
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SidebarComponent],
      providers: [
        provideRouter(NAVIGATION_ITEMS.map((item) => ({ path: item.route.slice(1), component: DummyPageComponent }))),
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
  });

  it('renders exactly one link per NAVIGATION_ITEMS entry, in order, without duplicating routes', () => {
    const fixture = TestBed.createComponent(SidebarComponent);
    fixture.detectChanges();

    const links: NodeListOf<HTMLAnchorElement> = fixture.nativeElement.querySelectorAll('a');
    expect(links.length).toBe(NAVIGATION_ITEMS.length);
    NAVIGATION_ITEMS.forEach((item, index) => {
      expect(links[index].textContent).toContain(item.label);
    });
  });

  it('marks the current route as active', async () => {
    // Created before navigating, so RouterLinkActive's own subscription to
    // router events (set up in ngAfterContentInit) is already live and
    // reacts to the real NavigationEnd — navigating first and creating the
    // fixture afterwards asks it to detect a route that was "already"
    // active before it existed, which this Angular version doesn't resolve
    // reliably within a test's synchronous detectChanges() calls.
    const fixture = TestBed.createComponent(SidebarComponent);
    fixture.detectChanges();

    await router.navigateByUrl('/expenses');
    fixture.detectChanges();

    const activeLink: HTMLAnchorElement | null = fixture.nativeElement.querySelector('a.app-sidebar__link--active');
    expect(activeLink?.textContent).toContain('Expenses');
  });

  it('emits linkActivated when a nav link is clicked', () => {
    const fixture = TestBed.createComponent(SidebarComponent);
    fixture.detectChanges();
    const emitted = jasmine.createSpy('linkActivated');
    fixture.componentInstance.linkActivated.subscribe(emitted);

    const firstLink: HTMLAnchorElement = fixture.nativeElement.querySelector('a');
    firstLink.click();

    expect(emitted).toHaveBeenCalled();
  });
});
