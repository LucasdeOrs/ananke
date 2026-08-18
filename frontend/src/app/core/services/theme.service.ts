import { Injectable, signal } from '@angular/core';

export type ThemeMode = 'light' | 'dark';

const STORAGE_KEY = 'ananke-theme-mode';

// Drives the two classes theme.scss already reacts to (`.light-theme` /
// `.dark-theme`, see styles/theme.scss) — this service owns *when* they're
// applied, not *what* they do visually. Applies the class synchronously at
// the single point the mode can change (setMode) rather than via effect() —
// simpler and deterministic, since there's no other signal driving `mode`.
// No SSR guard here: this project has no server-side rendering (Phase 2.0
// chose `--ssr=false`), so `document`/`localStorage`/`window.matchMedia`
// are always available.
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly _mode = signal<ThemeMode>(this.resolveInitialMode());

  readonly mode = this._mode.asReadonly();

  constructor() {
    this.applyMode(this._mode());
  }

  toggle(): void {
    this.setMode(this._mode() === 'dark' ? 'light' : 'dark');
  }

  setMode(mode: ThemeMode): void {
    this._mode.set(mode);
    localStorage.setItem(STORAGE_KEY, mode);
    this.applyMode(mode);
  }

  private resolveInitialMode(): ThemeMode {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') {
      return stored;
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  private applyMode(mode: ThemeMode): void {
    const root = document.documentElement;
    root.classList.toggle('dark-theme', mode === 'dark');
    root.classList.toggle('light-theme', mode === 'light');
  }
}
