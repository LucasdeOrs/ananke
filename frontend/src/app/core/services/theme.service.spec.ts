import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

const STORAGE_KEY = 'ananke-theme-mode';

// A bare `{ matches }` object isn't a real MediaQueryList — anything else
// touching `window.matchMedia` during the same test run (e.g. CDK's
// BreakpointObserver, used by ShellComponent) calls `addListener`/
// `addEventListener` on whatever this returns and throws if they're
// missing. Stub the full interface so this mock is safe regardless of what
// else happens to call matchMedia while it's active.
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

describe('ThemeService', () => {
  let matchMediaSpy: jasmine.Spy;

  function setPrefersDark(matches: boolean): void {
    matchMediaSpy.and.returnValue(stubMediaQueryList(matches));
  }

  beforeEach(() => {
    localStorage.removeItem(STORAGE_KEY);
    document.documentElement.classList.remove('dark-theme', 'light-theme');
    matchMediaSpy = spyOn(window, 'matchMedia');
    setPrefersDark(false);
  });

  afterEach(() => {
    localStorage.removeItem(STORAGE_KEY);
    document.documentElement.classList.remove('dark-theme', 'light-theme');
  });

  it('defaults to light when nothing is stored and the OS prefers light', () => {
    setPrefersDark(false);
    const service = TestBed.inject(ThemeService);

    expect(service.mode()).toBe('light');
    expect(document.documentElement.classList.contains('light-theme')).toBe(true);
    expect(document.documentElement.classList.contains('dark-theme')).toBe(false);
  });

  it('falls back to the OS preference (dark) when nothing is stored', () => {
    setPrefersDark(true);
    const service = TestBed.inject(ThemeService);

    expect(service.mode()).toBe('dark');
    expect(document.documentElement.classList.contains('dark-theme')).toBe(true);
  });

  it('prefers a stored value over the OS preference', () => {
    localStorage.setItem(STORAGE_KEY, 'dark');
    setPrefersDark(false);
    const service = TestBed.inject(ThemeService);

    expect(service.mode()).toBe('dark');
  });

  it('ignores an invalid stored value and falls back to the OS preference', () => {
    localStorage.setItem(STORAGE_KEY, 'not-a-real-mode');
    setPrefersDark(true);
    const service = TestBed.inject(ThemeService);

    expect(service.mode()).toBe('dark');
  });

  it('toggle() alternates the mode, persists it, and swaps the DOM class', () => {
    setPrefersDark(false);
    const service = TestBed.inject(ThemeService);
    expect(service.mode()).toBe('light');

    service.toggle();

    expect(service.mode()).toBe('dark');
    expect(localStorage.getItem(STORAGE_KEY)).toBe('dark');
    expect(document.documentElement.classList.contains('dark-theme')).toBe(true);
    expect(document.documentElement.classList.contains('light-theme')).toBe(false);

    service.toggle();

    expect(service.mode()).toBe('light');
    expect(localStorage.getItem(STORAGE_KEY)).toBe('light');
  });

  it('setMode() sets an explicit mode regardless of the current one', () => {
    setPrefersDark(true);
    const service = TestBed.inject(ThemeService);
    expect(service.mode()).toBe('dark');

    service.setMode('light');

    expect(service.mode()).toBe('light');
    expect(localStorage.getItem(STORAGE_KEY)).toBe('light');
    expect(document.documentElement.classList.contains('light-theme')).toBe(true);
  });
});
