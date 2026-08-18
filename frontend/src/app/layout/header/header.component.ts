import { Component, computed, inject, input, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { NAVIGATION_ITEMS } from '../../core/config/navigation.config';
import { ThemeService } from '../../core/services/theme.service';

const DEFAULT_TITLE = 'Ananke';

// Infra-only: derives the page title from the same NAVIGATION_ITEMS config
// the Sidebar renders (single source of truth — no `data.title` per route),
// and toggles ThemeService directly (a root singleton, so no event needs to
// round-trip through the Shell for this). No business logic.
@Component({
  selector: 'app-header',
  standalone: true,
  imports: [MatToolbarModule, MatButtonModule, MatIconModule, MatTooltipModule],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent {
  private readonly router = inject(Router);
  private readonly themeService = inject(ThemeService);

  readonly showMenuButton = input(false);
  readonly menuToggle = output<void>();

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
      startWith(this.router.url),
    ),
    { requireSync: true },
  );

  readonly pageTitle = computed(() => {
    const url = this.currentUrl();
    const match = NAVIGATION_ITEMS.find((item) => url === item.route || url.startsWith(`${item.route}/`));
    return match?.label ?? DEFAULT_TITLE;
  });

  readonly themeMode = this.themeService.mode;

  toggleTheme(): void {
    this.themeService.toggle();
  }
}
