# ANANKE

# Frontend Architecture

**Version:** 1.15

**Status:** Draft — Phase 2.0 (Frontend Foundation), updated for Phase 2.1
(Frontend Core UI / Design System), Phase 2.2 (Dashboard / Financial
Overview), Phase 2.3 (Expenses — first full CRUD feature), Phase 2.4
(Budgets), Phase 2.5 (Financial Profile), Phase 2.6 (AI Conversation),
Phase 2.7 (Purchase Simulation), Phase 2.8 (Basic Recommendations),
Phase 2.9 (Financial Planning), Phase 3.1 (Frontend Hardening —
Idempotency-Key), Phase 3.2 (Category Management — full CRUD),
Phase 3.3 (Goal Management — full CRUD), Phase 3.4 (Recurring
Expenses — full CRUD, `Product-roadmap.md` Phase 2), and Phase 3.6
(Financial Insights — read-only summary, `Product-roadmap.md` Phase 2;
Phases 3.5 and 3.7 were backend/AI-only, no frontend changes)

---

# Purpose

Documents the Angular frontend foundation set up in Phase 2.0: folder
structure, the feature pattern, API communication, signal-based state, and
component conventions. No business screen exists yet — this describes
infrastructure only, meant to be built on by each feature's own phase.

Phase 2.1 (Frontend Core UI / Design System) built the reusable UI layer on
top of this foundation — design tokens, theming, notifications, centralized
navigation, and the shared component library. That layer has its own
document, `docs/frontend-design-system.md`; this file is updated only where
Phase 2.1 changed something structural described here (the Shell now reads
layout tokens, placeholder pages changed shape).

---

# Stack

- Angular 18.2.x, standalone components only (no NgModules for features).
- Angular Material 18.2.x / Material 3 (`mat.define-theme`).
- TypeScript strict mode (`strict`, `strictTemplates`, `strictInjectionParameters`, all on).
- Signals as the primary state mechanism; RxJS for async/HTTP plumbing underneath.
- Angular Router, lazy-loaded standalone routes (`loadComponent`).
- `HttpClient` with functional interceptors (`withInterceptors`), not class-based `HttpInterceptor`.

---

# Folder structure

```
src/app/
├── core/                    # singletons, app-wide — imported by features, never the reverse
│   ├── api/                 # ApiService — the only thing that talks HTTP directly
│   ├── interceptors/        # functional HttpInterceptorFn — request-context, error
│   ├── services/            # other app-wide singletons (RequestContextService)
│   ├── models/              # contracts shared across features (mirrors backend contracts)
│   └── config/               # DI tokens (API_BASE_URL), NAVIGATION_ITEMS (Phase 2.1)
├── shared/                  # reusable, feature-agnostic UI
│   ├── components/          # design-system components (Phase 2.1) — see docs/frontend-design-system.md
│   ├── directives/
│   ├── pipes/
│   └── utils/
├── features/                 # one folder per business area, isolated from each other
│   ├── dashboard/ expenses/ budgets/ planning/ simulations/ profile/ chat/ categories/
│   └── <feature>/
│       ├── pages/            # routed components
│       ├── components/       # feature-local, non-routed components
│       ├── services/         # feature-local orchestration over ApiService
│       ├── models/            # feature-local types not shared elsewhere
│       └── state/             # signal-based store(s), see below
└── layout/
    ├── shell/                # toolbar + responsive sidenav + <router-outlet>
    ├── header/
    └── sidebar/
```

**Rule**: a feature never imports from another feature. Anything two features
need shows up in `core/` or `shared/` instead. This is the same isolation
principle the backend already applies between capabilities.

---

# API communication

`core/api/api.service.ts` is the **only** place that calls `HttpClient`
directly. It centralizes:

- Building the URL from `API_BASE_URL` (an injection token reading
  `environment.apiBaseUrl` — see `core/config/api.config.ts`) — no service
  or component ever hardcodes a URL.
- Unwrapping the backend's standard envelope
  (`{success, data, recommendations, warnings}`, docs/API-specification.md)
  into `ApiResult<T> = {data, recommendations, warnings}`.

It contains **zero business logic** — no feature-specific method exists on
`ApiService` itself (no `getExpenses()`). Feature services (in
`features/<feature>/services/`) call `ApiService.get/post/put/delete` and
own the feature-specific meaning of the response.

Errors never reach `ApiService` as a success path — the backend returns
non-2xx status codes for every `{success:false}` case, so Angular's
`HttpClient` routes them to the error channel automatically, handled by
`core/interceptors/error.interceptor.ts` instead (see below).

---

# HTTP Interceptors

Both are **functional interceptors** (`HttpInterceptorFn`), registered in
`app.config.ts` via `provideHttpClient(withInterceptors([...]))` — the
modern standalone pattern, not the older class-based `HttpInterceptor`
service style.

## `request-context.interceptor.ts`

The backend generates `X-Request-Id`/`X-Correlation-Id` on every response
(`backend/src/common/request-context.middleware.ts`). This interceptor only
**observes** those response headers and stores the latest values in
`RequestContextService` (a small signal-holding service) — it never
generates or injects IDs itself. Useful later for support/bug-report
tooling ("include this request ID").

## `error.interceptor.ts`

Catches any failed HTTP call and normalizes it into an `ApiError`
(`status`, `code`, `message`, `field?`, `friendlyMessage`), reading the
backend's standard error envelope when present, falling back to a generic
`NETWORK_ERROR` when the request never reached the backend at all. It only
**builds** this structure — it never displays it (no snackbar/toast here).
Displaying an error is a decision each feature/component makes for itself.

---

# Models (`core/models/`)

TypeScript interfaces mirroring the backend's `application/contracts/*.ts`
shapes — `Expense`, `Budget`, `ProjectionResult`, `SimulationResult`,
`FinancialProfile`, `Category`, plus the envelope types (`ApiResult`,
`ApiError`) and `Recommendation`. `ChatMessage` is the one deliberately
**frontend-only** model — the backend has no concept of a message list (one
reply per call, server-side short-term memory only), so the UI needs its
own model to accumulate a conversation thread client-side.

Not a copy of Prisma models — these are shaped for what the UI needs to
render, matching the backend's *response* contracts, not its database schema.

**Known naming inconsistency, inherited from the backend and not fixed
here** (see `docs/frontend-integration-checklist.md`): the same value is
called `investmentGoal` on `FinancialProfile` and `investmentTarget` on
`ProjectionResult`/`SimulationResult`.

---

# State management (Signals)

Pattern demonstrated by `features/expenses/state/expense.store.ts`:

- A plain `@Injectable()` class — **not** `providedIn: 'root'**. It is meant
  to be provided by the feature's route or component, so its state is
  scoped to that feature and resets when the user navigates away, instead
  of accumulating forever as an app-wide singleton.
- Private writable `signal()`s, exposed as `.asReadonly()` — nothing outside
  the store can set state directly.
- `computed()` for derived state (e.g. `isEmpty`).
- Plain methods (`load()`) that call `ApiService` and update the signals in
  the subscription's `next`/`error` callbacks.

There is no global store and no NgRx. Each feature owns its own small
store(s); "não criar stores gigantes" — if a store starts accumulating
unrelated concerns, split it.

---

# Layout / Shell

`layout/shell/shell.component.ts` composes `layout/header` and
`layout/sidebar` around a Material `mat-sidenav-container` +
`<router-outlet>`. Responsiveness uses Angular CDK's `BreakpointObserver`,
converted to a signal via `toSignal()` (not `| async` in the template) —
consistent with the app-wide signals-first preference. Below the `Handset`
breakpoint the sidenav becomes an overlay (`mode="over"`) that closes on
navigation; above it, it's permanently visible (`mode="side"`).

All 7 routed pages (`/dashboard /expenses /budgets /planning /simulations
/profile /chat`) currently render `PageContainer` + `EmptyState` (Phase
2.1's shared design-system components, see
`docs/frontend-design-system.md`) — routes and lazy-loading are real,
content is not, by design for this phase. `shared/components/placeholder-page`
(the Phase 2.0 placeholder) was removed once all 7 pages migrated to this
pattern.

`shell.component.scss` now consumes `src/styles/tokens.scss` for its
sidenav width and content padding (`tokens.$sidebar-width`,
`tokens.$spacing-lg`) instead of hardcoded values — the only Phase 2.1
change to the Shell's own behavior; its responsive/overlay logic is
unchanged.

---

# Material 3 theme

`src/styles/variables.scss` — design tokens (palette choices, typography,
density). `src/styles/theme.scss` — the actual `mat.define-theme()` calls
and mixin includes, light theme applied under `:root`, dark theme under a
`.dark-theme` class and automatically via `prefers-color-scheme: dark` when
no explicit choice is set. No final visual design — azure/blue is a neutral
placeholder palette.

**As of Phase 2.1**, the dark theme is toggle-able from the UI (the theme
button in `layout/header`, backed by `core/services/theme.service.ts`) and
`theme.scss` also publishes a small set of semantic `--app-*` custom
properties (surface, text, border, success/warning/error/info) consumed
across the shared component library. `ThemeService` only adds/removes the
`.light-theme`/`.dark-theme` classes this file already reacted to since
Phase 2.0 — it did not change what those classes do. Full details,
including the exact token list and how each was derived from Material's
actual compiled CSS, are in `docs/frontend-design-system.md`.

**Known, expected build warning**: "The same color styles are generated
multiple times" — this is Angular Material's duplicate-style heuristic
firing because `all-component-themes()`/`all-component-colors()` are
invoked twice (light + dark). This is the documented, standard pattern for
a light/dark Material 3 theme and is safe to ignore; it is not a mistake to
"fix" by removing the dark theme.

---

# Component conventions

- Standalone only (`standalone: true` is implicit as of Angular 18's
  default, kept explicit here for clarity); no `NgModule` is created for
  any feature.
- New-style control flow (`@if`, `@for`) over `*ngIf`/`*ngFor`.
- Signal-based `input()`/`output()` functions over `@Input()`/`@Output()`
  decorators.
- `inject()` over constructor-parameter injection.
- Angular Material components only for UI — no other component library.

---

# Quality tooling

- **ESLint**: `@angular-eslint` (flat config, `eslint.config.js`) —
  recommended + stylistic TypeScript rules, template accessibility rules,
  `app` selector prefix enforced. `npm run lint`.
- **Prettier**: `.prettierrc.json` (single quotes, 120 print width, Angular
  HTML parser for templates). No enforced Prettier convention existed
  anywhere else in the repo to mirror (the backend has the dependency
  installed but no config file) — this is a fresh, minimal config, not an
  inherited one. `npm run format` / `npm run format:check`.
- **Tests**: Karma + Jasmine (Angular CLI default), `npm test`.

---

# Phase 2.2 additions — Dashboard (first real business screen)

Dashboard (`features/dashboard/`) is the first feature to actually consume
the backend and the Fase 2.1 design system together. It introduced two
small additions to `core/` that are meant to be reused by later features,
not Dashboard-specific:

## `core/services/categories.service.ts`

`providedIn: 'root'` — categories are static, seed-provisioned reference
data (read-only in this phase), the same for every feature that needs to
show a category name instead of a `categoryId`. One shared cache instead of
each feature re-fetching `GET /categories`. `load()` is idempotent (no-op
if already loaded or a load is in flight); `nameFor(categoryId)` falls back
to the raw id if the cache hasn't resolved that id yet, and never throws.

## `shared/pipes/money.pipe.ts`

The first entry in `shared/pipes/` (previously an empty placeholder
folder). A thin wrapper over Angular's own `formatCurrency`/
`getCurrencySymbol` (not `CurrencyPipe` — those are pure functions, so the
pipe needs no DI): converts the integer-cents amounts every money contract
returns into BRL, `pt-BR` formatting. Its only logic is the cents → major
unit conversion — no rounding or business rule.

`pt-BR` locale data (`registerLocaleData(localePt)`) is registered inside
`money.pipe.ts` itself, not in `app.config.ts` — note the import is
`@angular/common/locales/pt`, not `.../pt-BR`: there is no separate `pt-BR`
CLDR file in this Angular version, `pt` alone already is the
Brazilian-Portuguese data set (`pt-PT` is the separate Portugal variant).
Angular's locale resolution falls back from `'pt-BR'` to the registered
`'pt'` data automatically (strips the region subtag when no exact match
exists), so code can still ask for `'pt-BR'` by name. Registering it inside
the pipe's own module (rather than the eagerly-bootstrapped
`app.config.ts`) keeps the ~8kB of CLDR data out of the initial bundle —
`MoneyPipe` is only ever imported by Dashboard's card components, all
behind the lazy `/dashboard` route, so the locale data now loads as part of
that lazy chunk instead. This was found empirically: registering it in
`app.config.ts` first was tried, measured a real ~45kB initial-bundle
increase from it, and moved the registration here instead — see the Phase
2.2 report for the before/after numbers.

## `DashboardStore` — independent-resource pattern

`features/dashboard/state/dashboard.store.ts` extends the `ExpenseStore`
pattern (feature-scoped, plain `@Injectable()`, not `providedIn: 'root'`)
to a screen with **more than one** backend resource. Where `ExpenseStore`
has one `(data, loading, error)` triple, `DashboardStore` has four —
`summary`, `safeToSpend`, `budgets`, `recentExpenses` — each with its own
independent triple and its own private `loadX()`/public `retryX()` method.
`refresh()` just calls all four load methods; nothing combines their
observables (no `forkJoin`), so a failure in one never touches the other
three's state. This was a deliberate choice over `forkJoin`: getting the
same per-resource error isolation out of `forkJoin` would need a
`catchError` on every inner observable anyway, which is more machinery for
the same result. The four blocks are intentionally not collapsed into a
generic `Resource<T>` helper — kept as plain, repeated code, since it is
the only caller and CLAUDE.md's "three similar lines over a premature
abstraction" applies directly here.

There is no `DashboardService` — every call `DashboardStore` makes is a
single, direct `ApiService.get()`; an intermediate service would be a
passthrough with no behavior of its own.

## Endpoints Dashboard actually calls

`GET /planning/projection`, `GET /planning/safe-to-spend`, `GET /budgets`,
`GET /expenses?limit=5` (most recent 5 overall, not scoped to the current
month), `GET /categories` — all five omit `month`/`year` where applicable,
since every one of those endpoints already defaults to the current period
server-side when the query param is absent (verified in
`projection.service.ts`/`budget.service.ts`'s `resolvePeriod()`). No new
endpoint was added; none of Dashboard's numbers are computed client-side.

`ProjectionResult.totalSpent` (all active expenses in the period) and the
sum of `BudgetView.consumedAmount` across `GET /budgets` (only categories
with a budget) are **not** the same number by design — Financial Summary
and Budget Overview keep them visually and semantically separate rather
than reconciling them.

---

# Phase 2.3 additions — Expenses (first full CRUD feature)

`features/expenses/` is the first screen with create/edit/delete, the first
Reactive Form in the app, and the first production use of `MatDialogModule`
and `NotificationService` (both existed since Phase 2.1, unused until now).

## `ExpenseStore` — expanded, not replaced

The Phase 2.0 read-only `ExpenseStore` (`load()` only) now also has
`create()`, `update()`, `delete()`, `loadMore()`, and `refresh()`. Same
feature-scoped pattern as before (`@Injectable()`, not `providedIn: 'root'`,
provided by `ExpensesPageComponent`). Four independent state triples, not
one shared `loading`/`error`: listing (`expenses`/`total`/`loading`/`error`),
saving (`saving`/`saveError` — shared by create and update), and deleting
(`deletingId`/`deleteError`). A failed delete never makes the list look
broken; submitting the form never flips the list into a loading spinner.
`saveError` is the full `ApiError` (not just a message string) so the form
can read `.field` and map server-side validation errors onto the matching
control.

Pagination is "load more" by accumulation (`loadMore()` appends, advancing
`offset` by however many items are already loaded), not `MatPaginator` —
the backend has no server-side sort and only `limit`/`offset`, so a page-
index UI would be more machinery than the contract supports. `load()`
always forces `limit=20`/`offset=0` after the spread, so a caller can never
accidentally carry over a stale offset from a previous `loadMore()`.

## Dialogs need an explicit `injector`

`MatDialog.open()` does **not** inherit the calling component's injector by
default (confirmed against `MatDialogConfig.injector`'s docs, not assumed) —
without passing `injector: this.injector` (captured via `inject(Injector)`
in `ExpensesPageComponent`), `ExpenseFormComponent`'s `inject(ExpenseStore)`
would resolve a different instance (or throw), not the page's own. Every
`dialog.open()` call for `ExpenseFormComponent` passes this explicitly;
`ConfirmDialogComponent` doesn't need it since it has no dependency on the
page's store.

`ExpenseFormComponent` is opened directly (`dialog.open(ExpenseFormComponent,
{...})`) for both create and edit, same as `ConfirmDialogComponent` — no
separate `expense-dialog` wrapper component exists.

## Signals + `effect()` replacing dialog-closing observables

Rather than the store's mutation methods returning `Observable<T>` for
callers to subscribe to, they stay `void` (consistent with the existing
`load()`) and the form dialog reacts to `store.saving()`/`store.saveError()`
via an `effect()` that detects the save-finished edge and closes itself
(success) or maps the error onto the form (field-level) /
`NotificationService.error()` (no matching field). `ExpensesPageComponent`
uses the same edge-detection pattern for delete
(`deletingId`/`deleteError`), firing exactly one notification per delete
regardless of outcome. Both effects guard against firing on unrelated
signal changes by tracking "this dialog/page actually triggered a
mutation," not just "the signal changed."

## Money conversion lives only at the form's edges

The form field is decimal reais; the contract is integer cents. Conversion
(`Math.round(reais * 100)` on submit, `cents / 100` when populating an edit)
happens only in `ExpenseFormComponent` — `MoneyPipe` is never used there,
only in `ExpenseListComponent` for display.

## `<select matNativeControl>`, not `<mat-select>`

Both the category filter and the category form field use a native `<select
matNativeControl>` inside `mat-form-field` (the selector `MatInputModule`
already provides for native controls) instead of `MatSelectModule`. This
was a direct empirical finding, not a stylistic choice: bisecting the
initial bundle overage (below) isolated `MatSelectModule` (CDK Overlay +
listbox + a11y active-descendant tracking) as the dominant single
contributor. `matNativeControl` keeps the identical Material form-field
look (floating label, outline, error state) with none of that overlay
machinery — the same reasoning already applied to the date field (native
`<input type="date">` over `MatDatepickerModule`, decided during planning).

## No `MatTable`/`MatSort`/`MatPaginator`

`ExpenseListComponent` is a single semantic-HTML list (CSS `role="table"`
grid on desktop, stacked cards on mobile via the same 599.98px breakpoint
convention as Dashboard) — not `MatTableModule`. The backend has no
server-side sort and only basic `limit`/`offset`, so a full data-table
would be infrastructure the contract doesn't support using.

## Bundle: budget raised from 650kB to 720kB, after bisection

Initial implementation measured **714.74kB**, over the then-650kB budget.
Investigated by empirical bisection (temporarily removing one component/
module at a time and rebuilding) before touching the budget, same method as
Phase 2.2: `MatDialogModule`-via-`ExpenseFormComponent` alone cost ~12kB;
`MatSelectModule` (used for the category selects) alone cost ~56kB — by far
the dominant contributor. Replacing `<mat-select>` with `<select
matNativeControl>` (see above) recovered most of that, landing at
**691.30kB**. The residual ~25kB above the old budget is diffuse — a small
confirmed leak of Reactive Forms' own `ng-invalid`/`ng-untouched` status
classes into an eager chunk, plus the unavoidable first-time cost of
`ReactiveFormsModule`/`MatDialogModule`/`MatFormFieldModule`/`MatInputModule`
now being genuinely used in production rather than dead-code-eliminated.
Budget raised to 720kB with this documented reasoning — not raised blindly.

---

# Phase 2.4 additions — Budgets

`features/budgets/` is the second full CRUD feature (after Expenses), built
against a genuinely simpler contract: no delete endpoint, no pagination, no
"all periods" listing mode — `GET /budgets` always resolves to exactly one
month/year, defaulting server-side to the current period when omitted.

## `BudgetStore` — new file, same pattern as `ExpenseStore`

Feature-scoped (`@Injectable()`, not `providedIn: 'root'`), provided by
`BudgetsPageComponent`. Two independent state groups: listing
(`budgets`/`totalBudget`/`remainingBudget`/`utilization`/`loading`/`error`/
`filter`) and saving (`saving`/`saveError`, shared by create and update — no
`deletingId`/`deleteError` group exists, since Budgets has no delete
endpoint). `saveError` is the full `ApiError`, same reason as Expenses: the
form needs `.field` to map server errors onto the matching control.

One deliberate divergence from `ExpenseStore`: `load()` defaults internally
to the current period when called with no argument, instead of requiring
the caller to always pass a filter. `ExpenseStore.load()` intentionally does
*not* do this, because "no filter" is a meaningful state for Expenses (all-
time listing). For Budgets there is no equivalent meaningful "no period"
state — the backend always resolves to a period regardless — so defaulting
inside the store avoids every caller needing to independently compute
"today's month/year."

`refresh()` (called after every successful create/update) reloads whatever
period is currently in `filter` — **not** the period a just-created budget
belongs to. This is deliberate, approved Phase 2.4 behavior: creating a
budget for a different month than the one currently displayed does not
navigate the page away from what the user was looking at. It falls out of
the implementation for free — `create()`/`update()` never touch `_filter`,
only `load()` with an explicit argument does.

## Aggregate summary — zero extra requests

`totalBudget`/`remainingBudget`/`utilization` shown at the top of the page
are the same three fields `GET /budgets` already returns alongside
`budgets[]` — no second endpoint, no client-side sum. They automatically
track whatever period is selected because they're populated by the exact
same `load()` call as the list itself.

## `BudgetFormComponent` — period is a create-only concept

Same shape as `ExpenseFormComponent`: opened directly via
`dialog.open(BudgetFormComponent, { data, injector: this.injector, ... })`,
same explicit-injector requirement (`MatDialogConfig.injector` — MatDialog
does not inherit the opener's injector by default), same `<select
matNativeControl>` instead of `MatSelectModule`, same reais-in-the-form/
cents-in-the-contract conversion at the submit/populate edges only, same
`effect()`-based edge detection on `store.saving()`/`store.saveError()` to
close the dialog and notify on success or map field errors otherwise.

The one real difference: edit mode never renders `categoryId`/
`planningMonth`/`planningYear` as editable controls — only as static
read-only context text — because `UpdateBudgetDto` only accepts
`limitAmount` (`Budget.entity.ts`'s only mutator is `updateLimit()`). Create
mode pre-fills `planningMonth`/`planningYear` from the page's currently
selected period but leaves them editable, since `CreateBudgetDto` genuinely
accepts a different period than "today."

## No `ConfirmDialogComponent` in this feature

Deliberate — there is nothing to confirm. Budgets has no delete operation
(`BudgetsController` only exposes `POST`/`PUT`/`GET`); a budget's limit can
be changed but the budget itself can never be removed once created.

## No category filter in the UI

`GET /budgets` accepts `categoryId` as a query param, but the Budgets page
doesn't expose it — every period returns at most one row per category
(unique constraint `userId_categoryId_planningMonth_planningYear`), so a
category filter would only ever narrow a handful of rows down to one.
Approved Phase 2.4 decision, not an oversight.

## Bundle: no measurable change

**691.30kB**, identical to the Phase 2.3 baseline down to the byte — the
`budgets-page-component` lazy chunk (14.21kB) absorbed every new module
this feature needed (`MatFormFieldModule`, `MatInputModule`,
`MatDialogModule`, `MatProgressBarModule`, `ReactiveFormsModule`,
`MatButtonModule`, `MatIconModule`) without touching the eager bundle at
all — confirmed by the same literal-CSS-class-string grep used in Phase
2.2/2.3 to catch leaks, which found none. No budget change was necessary.

---

# Phase 2.5 additions — Financial Profile

`features/profile/` is the third full CRUD-shaped feature, and the first
one to intentionally diverge from the Expenses/Budgets visual pattern: no
`MatDialog`, no list, no `EmptyState`. The domain justifies the divergence —
`GET/PUT /profile` govern a single, always-existing record (seed-
provisioned, no create endpoint), not a collection.

## `ProfileStore` — no `filter`, no `refresh()`

Feature-scoped (`@Injectable()`, not `providedIn: 'root'`), same family as
`ExpenseStore`/`BudgetStore`, but the simplest of the three: `profile` (a
single `FinancialProfile | null`, not an array) / `loading` / `error` for
the read side, `saving` / `saveError` (`ApiError`, for `.field` mapping) for
the write side. No pagination state, no delete state — neither exists in
this contract.

`update()` sets `profile` directly from the `PUT` response instead of
calling a second `GET`/`refresh()` — confirmed by e2e that `PUT /profile`
always returns the complete `ProfileView`, even for a partial patch, so a
follow-up read would just re-fetch what the write already returned.

## `ProfileFormComponent` — embedded, not a dialog

Rendered directly inside `ProfilePageComponent`'s template (inside an
`AppCard`), not opened via `MatDialog`. Expenses/Budgets use a dialog
because a list needs to stay visible underneath it while creating/editing
one of several items; Profile has no list — a modal here would only wrap
the page's entire content for no functional reason. Approved Phase 2.5
decision, not a default.

Purely presentational: `profile` / `saving` / `saveError` in, `save` (an
`UpdateFinancialProfileRequest`) out. Doesn't inject `ProfileStore` or
`NotificationService` itself — `ProfilePageComponent` owns both and decides
what to show. One `FormGroup`, one Save button for all 4 fields together
(`monthlyIncome`, `investmentGoal`, `currency`, `timezone`) — the API
supports a partial patch, but the form always submits its current full
state rather than exposing 4 independent per-field saves.

`monthlyIncome`/`investmentGoal`: reais in the form, integer cents in the
contract — same conversion as `Expense.amount`/`Budget.limitAmount`, at the
submit/populate edges only. **`Validators.min(0)`, not `min(0.01)`** like
Expense/Budget — `FinancialProfile.entity.ts` documents zero as a
meaningful value ("not configured yet"), not an error.

`currency`/`timezone`: plain text inputs, `maxlength` mirroring
`UpdateProfileDto` exactly (10/50). No dropdown — the backend defines no
enum/whitelist of valid values for either field, only a length constraint,
so a curated list would be inventing a rule the contract doesn't have.

**Known, pre-existing limitation surfaced by this audit, not fixed here**:
`MoneyPipe` formats every amount as `BRL`/`pt-BR`, hardcoded — it does not
read `FinancialProfile.currency`. Changing `currency` in this form has no
visible effect anywhere else in the app yet. Out of scope for Phase 2.5
(explicitly excluded — no `MoneyPipe` changes); noted as a possible future
improvement, not a bug introduced here.

## Field-error routing, split across two components

`ProfileFormComponent` maps a field-level `saveError` (`error.field` matches
one of its own controls) onto that control via `setErrors({ server })` —
inline, via its own `effect()`. `ProfilePageComponent` owns a second
`effect()` (edge-detection on `store.saving()`/`store.saveError()`, same
technique as `ExpensesPageComponent`'s delete-notification effect) that
fires `NotificationService.success()`/`.error()` — but **only** for a
fieldless error or no error at all. A field-matched error gets no toast, to
avoid showing the same problem twice.

**Verified, not assumed, before relying on this split**: `main.ts`'s
`ValidationPipe({ whitelist: true, transform: true })` has no custom
`exceptionFactory`, so `class-validator`'s default `400 VALIDATION_ERROR`
response (e.g. a negative `monthlyIncome`) carries **no `field`** at all —
only hand-thrown domain exceptions (`INVALID_CURRENCY`, `INVALID_AMOUNT`,
etc., themselves gated behind the DTO and practically unreachable via HTTP)
set one. In practice, most real validation failures for this endpoint
surface via the generic toast, not inline — an honest limitation of the
backend's current error shape, not something this phase alters.

## No `EmptyStateComponent` in this feature

Same reasoning as Dashboard's Financial Summary/Safe-to-Spend cards: the
profile always exists once the request succeeds (seed-provisioned, no
create operation in this API) — only loading/error/success apply, never a
legitimate "no data" state.

## Bundle: no measurable change

**691.30kB**, byte-identical to the Phase 2.4 baseline — the
`profile-page-component` lazy chunk (7.38kB, the smallest of the three CRUD
features so far) absorbed every module this feature needed
(`MatFormFieldModule`, `MatInputModule`, `MatButtonModule`,
`ReactiveFormsModule` — **no `MatDialogModule`**, per the embedded-form
decision above) without touching the eager bundle. Confirmed via the same
literal-string grep used in Phases 2.2–2.4; no leaks found, no budget
change was necessary.

---

# Phase 2.6 additions — AI Conversation (Chat)

`features/chat/` is the first feature with a genuinely new visual pattern —
a conversational thread, not a form/list/card. It's also the simplest
store yet: `POST /chat` is the only call this feature ever makes; there is
no `GET`, because the backend keeps its own short-term memory server-side
and returns one reply per call (`core/models/chat.model.ts`'s `ChatMessage`
was already documented, since Phase 2.0, as "the one deliberately
frontend-only model" — this phase is the first to actually build on that).

## `ChatStore` — no `GET`, no `conversationId`

Feature-scoped, same family as the other four stores. `messages` is a
plain client-side accumulator (`ChatMessage[]`), lost on reload — nothing
here is persisted, matching the backend's own "no persisted history"
limitation. `sending`/`error` cover the single in-flight request.

`sendMessage(text)` appends the user's `ChatMessage` **immediately**,
before the `POST` resolves — a deliberate divergence from the
Expense/Budget "no optimistic update" rule, justified by a different
domain shape: that rule exists to stop the UI from claiming a *persisted
server resource* changed before the server confirms it. A chat message
isn't a persisted resource being represented — it was genuinely sent the
instant the user hit submit, so showing it immediately is accurate, not
optimistic-in-the-risky-sense.

`retry()` (needed for the message list's per-turn retry action, approved
in the Phase 2.6 plan) re-finds the **last user message already in the
thread** and re-sends its text, rather than calling `sendMessage()` again —
that avoids appending a second, duplicate user bubble on retry.

## `ChatInputComponent` — no `MatFormFieldModule`, no `ReactiveFormsModule`

A plain `<textarea>` styled with `tokens.scss`, not wrapped in
`mat-form-field` — approved Phase 2.6 decision (a floating label doesn't
suit a chat input, and it's one more module the lazy chunk doesn't need).
No `ReactiveFormsModule` either: a single local `signal('')` is enough for
one field whose only constraint (2000 chars) the `maxlength` DOM attribute
already enforces.

**Real template bug found and fixed during implementation**: `[maxlength]`
as a *property* binding on a plain `<textarea>` fails to compile
(`NG0303: Can't bind to 'maxlength' since it isn't a known property`) —
Angular's template compiler doesn't recognize it as a bindable DOM
property for that element, even though `HTMLTextAreaElement.maxLength`
genuinely exists at runtime. Fixed with `[attr.maxlength]="maxLength"`
(forces attribute-binding syntax, sidestepping the property-schema check
entirely). Caught by the test suite immediately (`ChatInputComponent`'s
own specs and every `ChatPageComponent` spec that renders it all failed
until this was fixed) — not shipped un-caught.

## `ChatMessageListComponent` — auto-scroll, testable without asserting real scroll positions

Presentational only, never calls `ApiService` directly. Auto-scrolls to
the newest message (or the "Thinking…" indicator) via an `effect()`
watching `messages()`/`sending()`, wrapped in `setTimeout` so the DOM has
already rendered the new node before `scrollIntoView()` runs.
`scrollToBottom()` is `protected` specifically so specs can spy on it
instead of asserting real pixel scroll offsets, which would be unreliable
in Karma's headless DOM.

## `ChatPageComponent` — inline retry stays, toast is additive

The per-turn failure is shown inline by `ChatMessageListComponent`
(`store.error()` drives an error bubble with its own Retry button) — that
state persists until the user retries or sends a new message. On top of
that, `ChatPageComponent` fires a **one-time** `NotificationService.error()`
toast using the same `sending()`/`error()` edge-detection technique already
established in `ExpensesPageComponent`/`ProfilePageComponent`, so a
failure is noticeable immediately even if the user has scrolled away from
the bottom of the thread. No success toast — receiving a reply is already
visibly obvious in the thread itself, unlike a Profile save or an Expense
mutation where the effect isn't otherwise visible.

## `recommendations` not rendered — approved scope boundary, not an oversight

`POST /chat` can return recommendations at the envelope's top level
exactly like every other endpoint (confirmed in the backend e2e suite: a
`simulate_purchase` tool-call surfaces a `SAFE_TO_SPEND` recommendation).
This phase deliberately reads only `data.message` and ignores
`recommendations`, consistent with every prior phase's decision not to
render that array anywhere yet.

## "Clear conversation" — local state only

Empties `ChatStore`'s three signals; no HTTP call, no `localStorage`. There
is nothing to clear server-side (the backend's own short-term memory isn't
reachable or clearable via any endpoint this app calls).

## Bundle: no measurable change

**691.33kB** vs. the Phase 2.5 baseline of **691.30kB** — a 0.03kB
difference, well within noise (a new lazy-route manifest entry, not a
functional change). The `chat-page-component` lazy chunk (7.34kB) is
essentially the same size as Profile's (7.38kB), consistent with both
avoiding `MatDialogModule`/`MatSelectModule`. Confirmed via the same
literal-string grep used in every phase since 2.2: zero Chat-specific
strings (`chat-message__*`, `chat-input__*`, `Thinking…`, `Clear
conversation`) found in any of the 6 eager-bundle files. No budget change
was necessary.

---

# Phase 2.7 additions — Purchase Simulation

`features/simulations/` is the second feature with no `GET` at all (after
Chat) and the first with genuinely no persistence *and* no client-side
accumulator — `POST /simulations` is completely stateless from the
frontend's perspective: no list, no thread, just one request → one result,
replaced by the next request.

## `SimulationStore` — the simplest state shape yet

Feature-scoped. `result: SimulationResult | null`, `loading`, `error`
(`ApiError | null`, the full object — not a friendly string — because
`CATEGORY_NOT_FOUND` arrives with `field: 'categoryId'` and
`SimulationFormComponent` needs that to map it onto the right control,
same reasoning as `SimulationStore`'s Expense/Budget/Simulation
predecessors).

`simulate()` clears `result` **immediately**, before the `POST` resolves
(approved Phase 2.7 decision) — a stale result must never sit next to a
fresh calculation in flight, and a failed attempt never restores it.
`reset()` ("New simulation") only clears local signals — no HTTP call,
nothing to clear server-side (nothing was ever persisted).

## Form + result on the same page — no dialog, no list

Unlike Expenses/Budgets (dialog, because a list needs to stay visible
behind it) or Profile (embedded form, single always-existing record), this
is the first "calculator" domain: a hypothetical purchase, entered and
evaluated on the same screen, with no navigation and no modal. `<select
matNativeControl>` for the optional category (not `MatSelectModule`, same
reasoning as every form since Phase 2.3); no `MatDialogModule` (nothing to
open over anything else).

## `affordable` and `goalPreserved` rendered as two independent indicators

The domain deliberately keeps these separate (`simulation-impact.calculator.ts`:
a purchase can be affordable — doesn't overdraw the balance — while still
missing the investment goal). `SimulationResultComponent` renders two
separate verdict badges, never merges them into one summary.

## Budget impact: one progress bar, not two

`projectedBudget` (when not `null`) is shown with a single
`mat-progress-bar` reflecting the **after** state only, with
before/after values written out as plain text — approved Phase 2.7
decision, avoiding the added complexity of two simultaneous bars for a
before/after comparison that reads fine as text.

## No `EmptyStateComponent`, no `ErrorStateComponent` in this feature

No `EmptyState`: there's no "list" that can legitimately be empty — before
the first simulation, the result section simply doesn't render at all (not
an empty/placeholder state, just absent). No `ErrorState`: a fieldless
simulation error (e.g. a bare `VALIDATION_ERROR` for `amount <= 0`, which
— confirmed again here, same finding as Phase 2.5/2.6 — carries no `field`
under `class-validator`'s default `ValidationPipe`) is fully covered by a
`NotificationService` toast; the form itself stays usable regardless, so a
persistent error block would only duplicate the same message the toast
already showed.

## Real template bug found and fixed during implementation

`@else if (store.result(); as result)` — the exact same `NG05105`-class
mistake first made (and fixed) in Phase 2.2's Dashboard cards: Angular's
new control-flow syntax only allows an `as` binding on the **primary**
`@if`, never on `@else if`. Caught immediately by
`SimulationsPageComponent`'s own test suite (every test that reached the
result-rendering branch failed to compile). Fixed the same way as Phase
2.2: nest the `@if (result(); as result)` inside the final bare `@else`.

## Bundle: negligible change

**691.53kB** vs. the Phase 2.6 baseline of **691.33kB** — a 0.20kB
difference, well within noise. The `simulations-page-component` lazy chunk
(11.95kB) is larger than Profile's/Chat's (~7.3kB each, no dialog) but
smaller than Expenses'/Budgets' (~14–20kB, both use `MatDialogModule`) —
consistent with this feature needing two sub-components (form + result)
but no dialog. Confirmed via the same literal-string grep used in every
phase since 2.2: zero Simulation-specific strings (`simulation-form__*`,
`simulation-result__*`, `Simulate a Purchase`, `Not affordable`, `New
simulation`) found in any of the 6 eager-bundle files. No budget change
was necessary.

---

# Phase 2.8 additions — Basic Recommendations

Audited first, implemented second (see the approved audit): `Recommendation`
is not a standalone backend capability. There is no `GET /recommendations`
and never was one — `RecommendationService` is a pure, synchronous domain
service woven into 4 existing endpoints (`GET /budgets`, `GET
/planning/projection`, `GET /planning/safe-to-spend`, `POST /simulations`),
confirmed by reading `budgets.module.ts`, `planning.module.ts`, and
`simulations.module.ts` directly. `ApiService.unwrap()` already surfaced
`recommendations` on every `ApiResult<T>` since Phase 2.0 — every store just
discarded it until now.

## No `features/recommendations/`, no `RecommendationStore`

Per the approved plan, this is **not** a standalone feature. A dedicated
page/store would have needed to either duplicate HTTP calls already made by
Dashboard/Budgets/Simulation, or aggregate across feature-scoped stores that
don't persist across navigation — neither reflects the real domain. Instead:
one shared, purely presentational component (`shared/components/
recommendation-list/`), fed by signals already-present stores now capture.

## `RecommendationListComponent` — presentational only

`input.required<Recommendation[]>()`, no HTTP, no injection beyond nothing.
Renders nothing when the array is empty (the common case). Severity → icon +
color mapping uses the existing semantic tokens (`--app-error`,
`--app-warning`, `--app-info`) already defined in `theme.scss` — no new
tokens introduced. A left accent border (3px, per-severity color) plus an
icon gives immediate scannability without extra decorative chrome.

## Stores: capture, don't compute

`DashboardStore`, `BudgetStore`, and `SimulationStore` each gained a private
`Recommendation[]` signal per endpoint capable of returning them, populated
directly from `result.recommendations` in the existing success callbacks —
zero new HTTP calls. `DashboardStore` additionally exposes a public
`recommendations` `computed()` that unions its 3 eligible sources
(`/planning/projection`, `/planning/safe-to-spend`, `/budgets` —
`/expenses` never generates any) and deduplicates by `type`+`categoryId`,
since the same category can independently trigger `BUDGET_WARNING` from both
the projection and the budgets endpoint. `BudgetStore` and `SimulationStore`
expose their single source directly, no dedup needed (one origin each).
`SimulationStore.simulate()` clears `recommendations` immediately (same
edge-detection-safe pattern as `result`), and `reset()` clears it too.

## Placement: contract-driven, not uniform

Dashboard's recommendations are genuinely different from Simulation's — the
former reflects the real current period, the latter is contextual to a
hypothetical (`before`/`after`) that hasn't happened. Both use the same
component, but:

- **Dashboard**: new `app-card` ("Recommendations") at the top of the grid,
  above the 4 existing cards — recommendations here summarize the whole
  period, so they read best before the per-resource detail cards.
- **Budgets**: new `app-card` between the period summary and the budget
  list, showing exactly what `GET /budgets` returned — no cross-store
  aggregation.
- **Simulation**: rendered inside the existing "Result" card, directly below
  `<app-simulation-result>` — visually part of the simulated outcome, not a
  separate persistent alert.
- **Chat**: unchanged, per the Phase 2.6 decision — conversational replies
  stay text-only.

## Contract fix: `Recommendation.type` narrowed to a literal union

`frontend/core/models/recommendation.model.ts` previously typed `type` as a
loose `string`; the backend's `recommendation.model.ts` already defines it
as `'BUDGET_WARNING' | 'BUDGET_EXCEEDED' | 'GOAL_AT_RISK' | 'SAFE_TO_SPEND'`.
Narrowed to match — a type-only widening fix found during the audit, no
runtime behavior change.

## Bundle: negligible change, confirmed via grep

**691.64kB** vs. the Phase 2.7 baseline of **691.53kB** — a 0.11kB
difference, within the noise band already established in Phase 2.7 (0.20kB).
`RecommendationListComponent` is only ever referenced from the 3 lazy page
components (`dashboard-page-component`, `budgets-page-component`,
`simulations-page-component`), never from anything eager. Confirmed by the
same literal-string grep used every phase since 2.2: zero hits for
`recommendation-list` or `Recommendations` across all 9 eager-bundle files.
No budget change was necessary.

---

# Phase 2.9 additions — Financial Planning

Closes a gap left open since Phase 2.0: `app.routes.ts` has registered a
`/planning` route since the very first scaffold, and Dashboard (Phase 2.2)
has linked to it ever since, but the page itself was always the Phase 2.0
placeholder (`EmptyState` with a "hasn't been built yet" message). Audited
first (see the approved audit): `CLAUDE.md`'s Phase 1 checklist was already
100% complete without Planning as a named item, so this phase isn't a new
roadmap capability — it's the Financial Planning capability (`GET
/planning/projection`, `GET /planning/safe-to-spend`, already complete on
the backend since Phase 1.8) finally getting the one thing Dashboard's
fixed-current-period view of the same data never offered: a period picker.

## `PlanningStore` — BudgetStore's period filter + DashboardStore's per-resource isolation

Feature-scoped, calls `ApiService` directly (no `planning.service.ts` —
same convention as every other store). `projection` and `safeToSpend` are
two fully independent resources, each with its own `loading`/`error`, same
pattern as `DashboardStore`'s four cards: a failure in one never blanks the
other. `load()` with no argument reloads the currently selected period
(current period on the first call); with an argument, switches the period
and reloads both — same convention as `BudgetStore.load()`.

## Recommendation dedup: a guarantee, not a coincidence

`GET /planning/projection` and `GET /planning/safe-to-spend` both derive
their `recommendations` from the exact same `generateForProjection(projection)`
call over the exact same `projection` object (see
`financial-planning.capability.ts`) — for a given period, they are
**always** identical today, not just occasionally overlapping the way
Dashboard's three independently-sourced recommendation arrays can be.
`PlanningStore.recommendations` still deduplicates by `type`+`categoryId`
defensively (same computed pattern as `DashboardStore`, Phase 2.8) rather
than trusting that guarantee — it's an implementation detail of the
backend, not part of the documented contract, and could diverge in a future
backend change with nothing here to catch it otherwise.

## `FinancialSummaryCardComponent` / `SafeToSpendCardComponent` promoted to `shared/components/`

Both were already pure `input()`/`output()` presentational components with
zero `DashboardStore` coupling (confirmed by reading them during the audit)
— Planning becoming a second real consumer was the trigger to promote them
out of `features/dashboard/components/`. Mechanical move only: content,
behavior, and templates are byte-for-byte unchanged; only relative import
paths shifted (one level shallower — `shared/components/X/` vs.
`features/dashboard/components/X/`). `DashboardPageComponent`'s imports
were updated to the new paths; nothing else about Dashboard changed, and no
new cross-feature import was introduced in either direction.

## UX: read-only, no dialog, no new visual pattern

Period picker uses the same `<input matInput type="month">` pattern already
paid for by Budgets (Phase 2.4) — no new bundle cost, no `matNativeControl`
(that's reserved for `<select>` dropdowns elsewhere in the app). Layout:
recommendations card (when non-empty) at the top, then the two cards in the
same responsive grid (`repeat(auto-fit, minmax(280px,1fr))`) Dashboard
already uses for the identical pair. No `MatDialogModule` (nothing to open —
this is a 100% read-only page), no `MatSelectModule`, no charts, no new
shared components beyond the two that were promoted (not created).

## Bundle: zero change to the Initial total

**691.64kB** vs. the Phase 2.8 baseline of **691.64kB** — no difference at
all. `planning-page-component`'s own lazy chunk is 4.40kB; promoting the two
cards to `shared/components/` also shrank `dashboard-page-component`'s own
chunk from 17.41kB to 12.43kB, since their code now lives once in a chunk
shared by both pages instead of being duplicated into Dashboard's own —
esbuild's automatic chunk graph picked this up without any manual splitting.
Confirmed via the same literal-string grep used every phase since 2.2: zero
hits for `planning-page__`, `financial-summary-card__`,
`safe-to-spend-card__`, or `app-planning-page` across all 9 eager-bundle
files. No budget change was necessary.

---

# Phase 3.1 additions — Frontend Hardening (Idempotency-Key)

Closes the one P2 finding from the Phase 3.0 closeout audit: the backend has
supported `Idempotency-Key` on `POST /expenses` and `POST /simulations`
since Phase 1.8 (`IdempotencyInterceptor` + `IdempotencyStore`, in-memory,
24h TTL, scoped per user), but no frontend code ever sent it — leaving a
real, if narrow, window for a network retry or double-submit to create a
duplicate financial record.

## No new service — one `crypto.randomUUID()` per call, at the call site

`ExpenseStore.create()` and `SimulationStore.simulate()` each pass `{
headers: { 'Idempotency-Key': crypto.randomUUID() } }` directly into the
existing `ApiService.post()` call — `ApiRequestOptions.headers` already
supported arbitrary headers since Phase 2.0, so no `ApiService` change was
needed either. No dedicated idempotency service was introduced: a value
computed once per method call, passed straight into the one request that
method makes, is the entire mechanism. `crypto.randomUUID()` is a native Web
Crypto API, available in every supported browser and in Karma's
ChromeHeadless runner — no new dependency.

## Key lifetime: one call, one key, never reused across calls

The key is generated as part of building the request options, before
`subscribe()` runs — so it's fixed for the lifetime of that single POST (any
network-level retry of that exact request would carry the same value,
satisfying the backend's dedup contract). A later, independent call to
`create()`/`simulate()` — including a user manually resubmitting after a
failed attempt — runs `crypto.randomUUID()` again and gets a fresh key,
since neither store holds a "pending" key in any signal or field across
calls. This was a deliberate choice over a store-level "current key" field:
neither store has (or needed) a cross-call retry mechanism, so there was
nothing for a persisted key to protect that a per-call one doesn't already
cover, and a persisted field would risk being reused past the operation it
was minted for.

## Everything else is untouched by design

`ApiService`, the two forms' public APIs, loading/error/success/toast/reset
behavior, and every other store are unchanged — this phase only added one
header expression to two existing `.post()` calls.

## Bundle: no change to the Initial total

**691.64kB**, identical to the Phase 3.0 baseline. Only the two affected
lazy chunks moved (`expenses-page-component` 20.39→20.44kB,
`simulations-page-component` 12.29→12.34kB — the size of one header object
literal plus a function call), with zero effect on the eager bundle.

---

# Phase 3.2 additions — Category Management (full CRUD)

The first phase since 2.2 that required backend changes — Category
Management went from `GET /categories` only to full `POST`/`PUT`/`DELETE`,
following the audit's approved decisions: `color`/`icon` stay out of the
contract, `isDefault` categories can be renamed but never deleted
(`CATEGORY_IS_DEFAULT`, 422), and deletion is a hard delete blocked by usage
(`CATEGORY_IN_USE`, 422) — no `active`/soft-delete flag, no migration.

## `CategoryStore` + `CategoriesService.refresh()`

`features/categories/state/category.store.ts` follows `ExpenseStore`'s
three-independent-concerns shape (listing / saving / deleting). After every
successful create/update/delete, it calls the existing app-wide
`CategoriesService.refresh()` (new method — `load()` stays idempotent,
`refresh()` forces a fresh `GET /categories` bypassing the `_loaded` guard)
so Expense/Budget/Simulation forms see a newly-created or renamed category
immediately, without any of them needing to know a mutation happened
elsewhere. `CategoriesService` remains a read-only cache — it gained a way
to invalidate itself, not create/update/delete methods of its own.

`CategoryStore.deleteError` deliberately keeps the full `ApiError`, not just
`friendlyMessage` (unlike `ExpenseStore.delete()`) — `CATEGORY_IN_USE` and
`CATEGORY_IS_DEFAULT` need visibly different toast text, and
`friendlyMessage` is generic per HTTP status (422 for both); the backend's
own `DomainException.message` is already specific and user-appropriate.

## Components: `CategoryFormComponent` / `CategoryListComponent` / `CategoriesPageComponent`

Same dialog-based CRUD shape as Expenses/Budgets — `ConfirmDialogComponent`
(built in Phase 2.1, unused until Phase 2.3) is reused again unmodified for
delete confirmation. `CategoryFormComponent` has a single `name` field
(required, max 50, matching the backend's `@db.VarChar(50)`) — no
`MatSelectModule`, no new Material modules, everything already paid for by
Expenses/Budgets.

## Bundle: small, expected, fully accounted for

**691.80kB** vs. the Phase 3.1 baseline of **691.64kB** — a genuine +0.16kB,
unlike prior phases' ~0kB deltas, because this is the first *new* route
(Planning in Phase 2.9 replaced an already-registered placeholder route; the
`/categories` route and its `NAVIGATION_ITEMS` entry are new eager literals
in `app.routes.ts`/`navigation.config.ts`). Confirmed via the same
literal-string grep used every phase: zero hits for `category-form__`,
`category-list__`, `categories-page__`, or the component selectors across
all 9 eager files — the one eager hit found was the expected route-path/nav-
label string itself, not feature code. `categories-page-component`'s own
lazy chunk is 10.48kB. No budget change was necessary.

---

# Phase 3.3 additions — Goal Management (full CRUD)

Not a roadmap-named capability — `Product-roadmap.md` never mentions "Goal
Management" as a phase item (every "goal" reference there is about the
existing `FinancialProfile.investmentGoal` field and its already-built
downstream effects in Simulation/Recommendations). It exists only as
Capability 4 of 7 in `Capabilities-specification.md`, provisioned
(`schema.prisma`'s `Goal` table) but never built. Built this phase on
explicit approval, scoped deliberately small: **CRUD only** — no
`progress`, no `projectedCompletion`, no integration with
`ProjectionService`, Recommendations, Expenses, or Budgets. `type` is a
free-form string with no taxonomy.

## `GoalStore` — Budget's period-filter shape, without a shared cache

`features/goals/state/goal.store.ts` mirrors `BudgetStore` almost exactly:
period-filter (`load()` with no argument reloads the selected period; with
an argument, switches it), independent `saving`/`deletingId` state groups.
Simpler than `CategoryStore` in one respect — nothing else in the app reads
goal data, so there's no `CategoriesService`-style shared cache to
`refresh()` after a mutation; `refresh()` here just reloads this store's own
`goals` signal for the currently selected period.

## `type`/`planningMonth`/`planningYear` are immutable after creation

`UpdateGoalDto` only accepts `targetAmount` — same convention as
`UpdateBudgetDto` only accepting `limitAmount`. `GoalFormComponent`'s edit
mode shows type/period as read-only context (not form controls), exactly
mirroring `BudgetFormComponent`'s category/period treatment.

## No unique constraint, deliberately

Multiple goals with the same `type` in the same period are allowed — the
schema never had a uniqueness constraint on `goals`, and adding one without
first defining what `type` taxonomy even means would have been inventing a
business rule not asked for (approved Phase 3.3 decision).

## Bundle: small, expected

**691.93kB** vs. the Phase 3.2 baseline of **691.80kB** — a genuine
+0.13kB, same order of magnitude and same cause as Phase 3.2's own
+0.16kB (a new route + `NAVIGATION_ITEMS` entry are eager literals in
`app.routes.ts`/`navigation.config.ts`). Confirmed via the same
literal-string grep used every phase: zero hits for `goal-form__`,
`goal-list__`, `goals-page__`, or the component selectors across all 9
eager files — the one eager hit found was the expected route-path/nav-label
string itself. `goals-page-component`'s own lazy chunk is 14.27kB. No
budget change was necessary.

---

# Phase 3.4 additions — Recurring Expenses (full CRUD)

The first `Product-roadmap.md` Phase 2 feature, entered by explicit product
decision after Phase 1's 6 items and all 7 `Capabilities-specification.md`
capabilities were complete. This feature manages the recurring expense
**template only** — `categoryId`, `description`, `amount`, `merchant`,
`startDate`, `endDate`, with `frequency` fixed to `"monthly"` (the only
value the backend supports in this phase). Occurrences are never created or
displayed by this feature: they're materialized lazily on the backend as
real `Expense` rows, so a materialized occurrence simply shows up on the
existing Expenses page like any manually-entered expense — there is
nothing new to render for it, and `RecurringExpenseFormComponent` never
touches `/expenses` at all.

## `RecurringExpenseStore` — `GoalStore` minus the period filter

`features/recurring-expenses/state/recurring-expense.store.ts` mirrors
`GoalStore`'s shape (independent `saving`/`deletingId` state groups,
`refresh()` after every mutation) but drops the period-filter signal
entirely — `GET /recurring-expenses` has no filter or pagination (templates
are few by nature, approved spec), so `load()` takes no argument and always
fetches the full list.

## No frequency selector, no calendar/chart

`RecurringExpenseFormComponent` renders "Monthly" as read-only context next
to the amount/category fields — a `<select matNativeControl>` with a single
disabled option would have been strictly worse UX for zero benefit, since
`frequency` isn't user-choosable in this phase at all. `startDate` follows
the same immutable-after-creation pattern as `GoalFormComponent`'s
type/period: a real `<input type="date">` in create mode, read-only context
in edit mode (the backend's `UpdateRecurringExpenseDto` never accepts it).
No calendar or chart component was introduced — approved Phase 3.4 UX
scope explicitly excluded them; start/end dates render as plain
`YYYY-MM-DD` text sliced from the ISO string, same convention as
`ExpenseFormComponent`'s date handling.

## `RecurringExpenseListComponent` — one more column than `GoalListComponent`

Same presentational structure (loading/error/empty states, edit+delete per
row, `deletingId` disables the row being deleted) with two date columns
added (`Start date`, `End date` — the latter rendered as `—` when unset).
No new shared component was needed.

## Bundle: new lazy chunk, zero eager growth

**692.45kB** vs. the Phase 3.3 baseline of **691.93kB** — a genuine
+0.52kB, same cause as every prior phase's small eager delta (a new route
+ `NAVIGATION_ITEMS` entry are eager literals in
`app.routes.ts`/`navigation.config.ts`). Confirmed via the same
literal-string grep used every phase: zero hits for
`recurring-expense-form__`, `recurring-expense-list__`,
`recurring-expenses-page__`, or the component selectors across all 9 eager
Initial chunk files. `recurring-expenses-page-component`'s own lazy chunk is
16.37kB. No budget change was necessary (692.45kB / 720kB).

---

# Phase 3.6 additions — Financial Insights (read-only)

Capability 5 of 7 (`Capabilities-specification.md`), the second
`Product-roadmap.md` Phase 2 feature ("Financial Reports"). Read-only —
this feature has no dialog, no form beyond the period picker, and no
create/update/delete anywhere.

## `InsightsStore` — the simplest period-filter store yet

`features/insights/state/insights.store.ts` follows `PlanningStore`'s
period-filter shape (`load()` with no argument reloads the selected period)
but drops the multi-resource independent-loading machinery entirely — there
is exactly one endpoint (`GET /insights/monthly`), so one
`loading`/`error`/`summary`/`recommendations` state group is enough. No
dedup logic either (`PlanningStore`'s `recommendations` combines and
deduplicates across two endpoints); Insights has only one source, so
`result.recommendations` is used as-is.

## Three feature-specific cards, not one

`SpendingTrendCardComponent`, `TopCategoriesCardComponent`, and
`BudgetHealthCardComponent` live under `features/insights/components/` —
each is a distinct data cluster from `MonthlyInsightsResult`, mirroring the
one-card-per-cluster granularity already established by
`BudgetOverviewCardComponent`/`RecentExpensesCardComponent` on the
Dashboard, rather than one large card with every field. None are promoted
to `shared/components/` — nothing outside this feature consumes
`MonthlyInsightsResult` yet (same bar `FinancialSummaryCardComponent` only
cleared once Planning became a second real consumer of `ProjectionResult`,
per its own Phase 2.9 note).

## `mat-progress-bar`, not a hand-rolled percentage bar

`TopCategoriesCardComponent` reuses `MatProgressBarModule` for each
category's percentage-of-total bar — the exact same choice
`BudgetOverviewCardComponent` already made — instead of a hand-rolled
`<div>` with `[style.width.%]`. Avoids re-deriving a color/track/fill
styling contract this project already has a working, tested answer for.

## No week view on the frontend — API/chat only

The backend ships all three routes documented in `API-specification.md`
(`/insights/monthly`, `/insights/categories`, `/insights/weekly`), but
`InsightsPageComponent` only calls `/insights/monthly` (which already
includes `topCategories`, i.e. the `/insights/categories` data at a glance).
`/insights/weekly` has no frontend page in this phase — it's reachable via
the API directly and via the AI's `get_weekly_insights` action, but adding
a second period-granularity switch (month vs. week) to the UI wasn't asked
for by any of the source-of-truth docs and would be exactly the kind of
premature surface area `Product-roadmap.md`'s "avoid building
infrastructure before proving the need" warns against. Revisit if a real
need for it shows up.

## `@else if (x(); as y)` is invalid Angular syntax — caught by the test suite, not by `tsc`

Two of the three new cards (`SpendingTrendCardComponent`,
`BudgetHealthCardComponent`) initially chained the `as` binding onto an
`@else if` block (`@else if (trend(); as t)`) to combine "is it present"
with "bind it to a name" in one line. Angular's control-flow syntax only
allows `as` on the *primary* `@if` — this is a template-compilation error,
not a TypeScript one, so `tsc --noEmit` passed cleanly on both components
while Karma failed immediately on `ng test` (JIT template compilation error
at component creation, so `beforeEach` itself throws — every test in the
suite fails, not just the ones touching the affected markup). Fixed by
nesting: `@else { @if (trend(); as t) { ... } }`. Flagging here because
`tsc` passing is not evidence a `@if`/`@else if`/`@for` block is valid —
only `ng build`/`ng test` actually compile templates.

## Bundle: new lazy chunk, zero eager growth

**692.73kB** vs. the Phase 3.5 baseline of **692.45kB** (Phase 3.5 touched
no frontend files, so the baseline is unchanged from Phase 3.4) — a genuine
+0.28kB, same cause as every prior phase's small eager delta (a new route +
`NAVIGATION_ITEMS` entry are eager literals in
`app.routes.ts`/`navigation.config.ts`). Confirmed via the same
literal-string grep used every phase: zero hits for
`spending-trend-card__`, `top-categories-card__`, `budget-health-card__`,
`insights-page__`, or the component selectors across all 9 eager Initial
chunk files. `insights-page-component`'s own lazy chunk is 12.23kB. No
budget change was necessary (692.73kB / 720kB).

---

# Known workspace-level issue and fix

`backend`'s `typescript` range (`^5.7.2`) is incompatible with what Angular
18.2's `@angular/compiler-cli` requires as a peer (`<5.6.0`) — this is a
genuine, unavoidable version conflict between the two workspaces, not a
mistake. npm correctly keeps an isolated nested
`frontend/node_modules/{typescript, @angular/compiler-cli, webpack, ...}`
island for the frontend's build toolchain because of it — this is expected
and fine.

What was **not** expected or fine: `rxjs` and (transiently) `@angular/common`
were *also* being nested this way on a fresh install, even though their
version ranges were actually compatible with the root-hoisted copy. Because
`@angular/common`'s own type definitions (resolved from the **root**
copy) referenced `rxjs`'s `Observable`/`Subscriber` types from the
**root** copy, while application code's own `import ... from 'rxjs'`
resolved to the **nested** copy (Node module resolution always prefers the
closest `node_modules`), TypeScript saw two structurally-identical but
nominally different `Observable` types and every interceptor/signal using
RxJS operators failed to compile. Fixed with a root-level `overrides` entry
in the workspace `package.json` (`"overrides": {"rxjs": "7.8.2"}`), forcing
a single shared `rxjs` instance across both workspaces. If this resurfaces
after a dependency bump, check for a similar range mismatch and consider
the same fix before assuming the code is wrong.
