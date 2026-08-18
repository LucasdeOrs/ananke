import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { NAVIGATION_ITEMS } from '../../core/config/navigation.config';
import { HeaderComponent } from './header.component';

const STORAGE_KEY = 'ananke-theme-mode';

@Component({ standalone: true, template: '' })
class DummyPageComponent {}

// See theme.service.spec.ts for why this needs to be a full stub, not a
// bare `{ matches }` object.
function stubMediaQueryList(matches: boolean): MediaQueryList {
  return {
    matches,
    media: '',
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  } as unknown as MediaQueryList;
}

describe('HeaderComponent', () => {
  let router: Router;

  beforeEach(async () => {
    localStorage.removeItem(STORAGE_KEY);
    document.documentElement.classList.remove('dark-theme', 'light-theme');
    spyOn(window, 'matchMedia').and.returnValue(stubMediaQueryList(false));

    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [
        provideRouter([
          ...NAVIGATION_ITEMS.map((item) => ({ path: item.route.slice(1), component: DummyPageComponent })),
          { path: '', component: DummyPageComponent },
        ]),
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
  });

  afterEach(() => {
    localStorage.removeItem(STORAGE_KEY);
    document.documentElement.classList.remove('dark-theme', 'light-theme');
  });

  function createFixture(): ComponentFixture<HeaderComponent> {
    const fixture = TestBed.createComponent(HeaderComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('hides the menu button by default', () => {
    const fixture = createFixture();
    expect(fixture.nativeElement.querySelector('[aria-label="Toggle navigation menu"]')).toBeNull();
  });

  it('shows the menu button and emits menuToggle when showMenuButton is true', () => {
    const fixture = createFixture();
    fixture.componentRef.setInput('showMenuButton', true);
    fixture.detectChanges();

    const emitted = jasmine.createSpy('menuToggle');
    fixture.componentInstance.menuToggle.subscribe(emitted);

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('[aria-label="Toggle navigation menu"]');
    expect(button).not.toBeNull();
    button.click();
    expect(emitted).toHaveBeenCalled();
  });

  it('derives the title from the current route', async () => {
    await router.navigateByUrl('/expenses');
    const fixture = createFixture();

    expect(fixture.nativeElement.querySelector('.app-header__title').textContent).toContain('Expenses');
  });

  it('falls back to "Ananke" for an unmatched route', async () => {
    await router.navigateByUrl('/');
    const fixture = createFixture();

    expect(fixture.nativeElement.querySelector('.app-header__title').textContent).toContain('Ananke');
  });

  it('toggles the theme via ThemeService when the theme button is clicked', () => {
    const fixture = createFixture();
    expect(document.documentElement.classList.contains('dark-theme')).toBe(false);

    const themeButton: HTMLButtonElement = fixture.nativeElement.querySelector('[aria-label="Switch to dark theme"]');
    expect(themeButton).not.toBeNull();
    themeButton.click();
    fixture.detectChanges();

    expect(document.documentElement.classList.contains('dark-theme')).toBe(true);
  });
});
