# ANANKE

# Frontend Design System

**Version:** 1.0

**Status:** Draft — Phase 2.1 (Frontend Core UI / Design System)

---

# Purpose

Documents the reusable UI layer built on top of Phase 2.0's foundation
(`docs/frontend-architecture.md`): design tokens, theming, notifications,
centralized navigation, and the shared component library. No business
screen exists yet — every feature page still renders a placeholder
(`PageContainer` + `EmptyState`). This document describes the design system
itself and the rules for extending it.

---

# Philosophy: Angular Material is the primary design source

This is **not** a parallel design system. Angular Material 3 (via
`mat.define-theme()` + `mat.all-component-themes()` /
`mat.all-component-colors()` in `src/styles/theme.scss`) is the source of
truth for color, typography, density, and elevation. Ananke's own tokens
exist **only** where Material genuinely has no equivalent — a layout
spacing scale, border radius, and transition timing are not Material
concepts in this API version, so they live in `src/styles/tokens.scss`
instead of being invented as a Material lookalike.

Every token in this system was checked against the actual compiled CSS of
this exact dependency combination (Angular Material 18.2.x,
`mat.define-theme()` API) before being written down — not assumed from
memory or from newer Material APIs. Two things that do **not** exist in
this version and are called out explicitly so they aren't reintroduced by
mistake:

- **`--mat-sys-*` custom properties** — that naming belongs to the newer,
  unified `mat.theme()` mixin, which this project does not use.
- **`--mat-sys-corner-*` / `--mat-sys-motion-*`** — no radius/motion tokens
  are exposed as CSS or Sass in this API. `tokens.scss`'s `$radius-*` /
  `$transition-*` values are therefore Ananke's own, not Material aliases.

What Material **does** expose here, verified by inspecting the compiled
output:

- `--mat-app-background-color` / `--mat-app-text-color` — real, theme-aware
  runtime CSS custom properties.
- `--mat-app-elevation-shadow-level-0` through `-24` — a full,
  theme-invariant elevation shadow system. Use these directly
  (`box-shadow: var(--mat-app-elevation-shadow-level-2)`); elevation is
  **not** duplicated anywhere in this design system.
- Everything else (surface, on-surface-variant, outline-variant, error,
  ...) exists only as **M3 color roles inside the theme object**, not as a
  runtime custom property. Getting them out requires
  `mat.get-theme-color($theme, $role)` at Sass-compile-time — see below.

---

# `--app-*` tokens (`src/styles/theme.scss`)

Because most M3 color roles aren't exposed as runtime CSS variables in this
API, `theme.scss` extracts the ones the app actually needs with
`mat.get-theme-color($theme, $role)` and republishes them as its own
`--app-*` custom properties, applied under `:root` (light),
`.dark-theme`, and the `prefers-color-scheme: dark` fallback:

| Custom property | Source | Notes |
|---|---|---|
| `--app-background` | `var(--mat-app-background-color)` | Real Material runtime variable, aliased for naming consistency. |
| `--app-text` | `var(--mat-app-text-color)` | Same. |
| `--app-surface` | `mat.get-theme-color($theme, surface)` | |
| `--app-text-secondary` | `mat.get-theme-color($theme, on-surface-variant)` | |
| `--app-text-disabled` | `on-surface` role at 38% alpha | M3 has no discrete "disabled text" role; 38% is the standard M3 disabled-content opacity. |
| `--app-border` | `mat.get-theme-color($theme, outline-variant)` | |
| `--app-error` | `mat.get-theme-color($theme, error)` | |
| `--app-success` | `#2e7d32` (light) / `#81c784` (dark) | **Not** a Material role — M3 only defines primary/secondary/tertiary/error. Chosen for reasonable contrast in both themes. |
| `--app-warning` | `#ed6c02` (light) / `#ffb74d` (dark) | Same — no Material equivalent. |
| `--app-info` | `#0288d1` (light) / `#4fc3f7` (dark) | Same — no Material equivalent. |

These are the **only** semantic color tokens in the app. There is no full
duplicate palette (no `--app-primary`, no `--app-secondary`) — anything
Material already exposes a usable value for should be consumed from
Material directly (Material CSS classes, or `mat.get-theme-color()` in
component Sass when a color role is needed outside a Material component).

---

# Layout tokens (`src/styles/tokens.scss`)

Plain Sass variables — not CSS custom properties, since they don't need to
change at runtime (no dark/light variant):

```scss
$spacing-xs: 4px;   $spacing-sm: 8px;   $spacing-md: 16px;
$spacing-lg: 24px;  $spacing-xl: 32px;

$radius-sm: 4px;    $radius-md: 8px;    $radius-lg: 16px;

$transition-fast: 100ms;  $transition-base: 200ms;  $transition-slow: 300ms;
$ease-standard: cubic-bezier(0.2, 0, 0, 1); // M3's standard easing curve

$header-height: 64px;
$sidebar-width: 240px;
```

Elevation is deliberately **not** here — use
`var(--mat-app-elevation-shadow-level-*)` directly in component styles.

---

# ThemeService (`core/services/theme.service.ts`)

`providedIn: 'root'`, Signals-based. Owns **when** `.light-theme` /
`.dark-theme` are applied to `<html>` — `theme.scss` (unchanged mechanism
from Phase 2.0) owns what those classes visually do.

Resolution priority on startup: `localStorage['ananke-theme-mode']` →
`prefers-color-scheme` media query → `light` fallback. An invalid/absent
stored value falls through to the OS preference, never silently defaults
to light while ignoring a real signal.

```ts
readonly mode: Signal<'light' | 'dark'>;  // asReadonly()
toggle(): void;                            // flips and persists
setMode(mode: 'light' | 'dark'): void;     // sets and persists
```

Toggling calls `applyMode()` synchronously (class toggle + `localStorage`
write) — no reload needed, no `effect()` involved, since `setMode` is the
only place `mode` ever changes.

---

# NotificationService (`core/services/notification.service.ts`)

`providedIn: 'root'`, thin wrapper over `MatSnackBar`.

```ts
success(message: string, durationMs = 4000): void;
error(message: string, durationMs = 4000): void;
info(message: string, durationMs = 4000): void;
```

**Critical rule, enforced by review, not by types:** `error.interceptor.ts`
never calls this service. The interceptor only normalizes failed HTTP calls
into an `ApiError` object — it has no opinion on whether, when, or how an
error is shown. Displaying a notification (success or error) is a decision
each feature makes explicitly, at the point it knows what the user was
trying to do. This keeps `NotificationService` fully unused by any
production code as of Phase 2.1 (confirmed by build inspection — see
Bundle section of the Phase 2.1 report) until a feature phase opts in.

---

# Centralized navigation

`core/models/navigation.model.ts` defines `NavigationItem { label, route,
icon }`. `core/config/navigation.config.ts` exports `NAVIGATION_ITEMS`, the
**single source of truth** for the app's primary navigation — 7 entries,
one per routed feature (Dashboard, Expenses, Budgets, Planning,
Simulations, Profile, Chat).

Both `layout/sidebar` (renders the links) and `layout/header` (derives the
current page title, by matching the router's current URL against
`item.route`) read from this same array. There is deliberately no second
source of truth via `data.title` on routes.

`categories` has no entry — no route/page exists for it yet (Phase 2.0
didn't create one). It will be added once a real route exists, not before.

---

# Shared components (`shared/components/`)

Six components, all pure presentation — none import `ApiService`, none
make HTTP calls, none contain business logic.

| Component | Selector | Inputs | Outputs | Notes |
|---|---|---|---|---|
| `PageContainerComponent` | `app-page-container` | `title` (required), `subtitle` | — | Structural wrapper every page uses: title/subtitle header + content projection. |
| `LoadingStateComponent` | `app-loading-state` | `message`, `size: 'small'\|'medium'\|'large'` (default `medium`) | — | `mat-spinner` at 24/40/64px. No business logic. |
| `EmptyStateComponent` | `app-empty-state` | `title` (required), `description`, `icon` (default `inbox`), `actionLabel` | `action` | Optional action button; emits, does not act. |
| `ErrorStateComponent` | `app-error-state` | `message` (required, `string`), `retryable` (default `false`) | `retry` | **Deliberately HTTP-agnostic** — takes a plain string, never `ApiError`. A caller passes `apiError.friendlyMessage`; this component doesn't know `ApiError` exists. |
| `AppCardComponent` | `app-card` | `title` | — | Minimal wrapper over `mat-card appearance="outlined"`. Not a place to grow feature logic — compose `mat-card` directly if you need more than a title. |
| `ConfirmDialogComponent` | `app-confirm-dialog` | (via `MAT_DIALOG_DATA`: `ConfirmDialogData { title, message, confirmLabel?, cancelLabel?, destructive? }`) | closes with `true`/`false` | `MatDialog`-based. Not wired to any real action in this phase — a future feature opens it with `dialog.open(ConfirmDialogComponent, { data })` and reads `afterClosed()`. |

## When to create a new shared component

Only when at least two features would otherwise duplicate the same
presentational pattern, and the pattern has no business meaning of its own
(if it needs to know about `Expense`, `Budget`, etc., it belongs in that
feature's `components/`, not here). A shared component never imports from
`core/api`, `core/models` (feature contracts), or any `features/*` path.

---

# Accessibility

- The theme toggle in `layout/header` has a dynamic `aria-label` and
  `matTooltip` reflecting the action it performs (e.g. "Switch to dark
  mode"), not a static label.
- `ErrorStateComponent`'s container has `role="alert"`.
- Icon-only buttons always carry an `aria-label`; nothing announces itself
  to assistive tech only through the mat-icon glyph.

---

# What does NOT belong in this design system

- **Business logic or feature-specific copy** in any `shared/components/*`
  — those components take generic inputs (`title`, `message`) and stay
  reusable across every feature.
- **A parallel Material palette.** If Material already exposes a usable
  value (directly as a class, or via `mat.get-theme-color()` in Sass),
  don't wrap it in a new `--app-*` token just for naming symmetry.
- **Elevation tokens.** Use `--mat-app-elevation-shadow-level-*` directly.
- **Automatic error display.** `error.interceptor.ts` builds `ApiError`
  objects; it never calls `NotificationService`. That wiring is a feature
  decision, made per call site, in a later phase.
- **New npm dependencies for UI.** Angular Material/CDK only.
- **Global/NgRx-style state for theme or navigation.** `ThemeService` and
  `NAVIGATION_ITEMS` are enough — no store is needed for either.

---

# Relationship to `docs/frontend-architecture.md`

`frontend-architecture.md` describes the app's structural foundation
(folders, API layer, interceptors, signal-based feature stores) from Phase
2.0 and is updated, not rewritten, to register the handful of Phase 2.1
decisions that affect it directly (shell now consumes `tokens.scss`,
placeholder pages now use `PageContainer`/`EmptyState` instead of the
now-removed `PlaceholderPageComponent`). This document is the place for
everything about the design system itself — tokens, theming, shared
components — and is expected to grow as later phases add to the shared
component library.
