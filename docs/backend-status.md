# ANANKE

# Backend Status

**Version:** 1.7

**Status:** Draft — snapshot as of Phase 1.8 (Backend Quality Gate), updated for Phase 3.2 (Category Management — full CRUD), Phase 3.3 (Goal Management — full CRUD), Phase 3.4 (Recurring Expenses — full CRUD + lazy materialization, Phase 2 of `Product-roadmap.md`), Phase 3.5 (AI capability whitelist expansion — Category/Goal/Recurring Expense management exposed to chat), Phase 3.6 (Financial Insights — Capability 5, read-only summaries/trends/budget health), Phase 3.7 (Better Categorization — merchant history suggestion, Phase 2 of `Product-roadmap.md`), and Phase 3.8 (Spending Pace recommendation + Category Corrections — closes issue #7's architecture decision, the last two Phase 2 items: "Automatic Notifications" and "Improved Conversations")

---

# Purpose

A single, current snapshot of what the backend actually does today, what it
deliberately doesn't yet, and the architectural decisions a future
contributor (or a frontend developer) needs to know before building against
it. Complements `Product-roadmap.md` (the aspirational, phase-by-phase
product vision) and `Capabilities-specification.md` (the full 7-capability
design) by stating plainly which parts of those documents are live code
today.

---

# Completed

## Capabilities (6 of 7 designed in Capabilities-specification.md)

- **Expense Management** — `POST/PUT/DELETE/GET /expenses`. Soft delete. Writes return `{expense, updatedBudget, updatedProjection}`, recalculated from the expense's own `occurredAt` period.
- **Budget Management** — `POST/PUT/GET /budgets`. Consumption always calculated live from active expenses, never stored.
- **Purchase Simulation** — `POST /simulations`. Never persists; `affordable` and `goalPreserved` are deliberately independent fields.
- **Financial Planning** — `GET /planning/projection`, `GET /planning/safe-to-spend`.
- **User Configuration** — `GET/PUT /profile` (financial profile fields only — categories/budgets/recurring-expenses configuration is out of scope).
- **Financial Insights** (Capability 5, full read-only surface as of Phase 3.6) — `GET /insights/monthly`, `GET /insights/categories`, `GET /insights/weekly`. See its own entry below.

Plus two surfaces not in the original 7:

**Category Management** (full CRUD as of Phase 3.2) — `GET/POST/PUT/DELETE
/categories`. Hard delete only: blocked with `CATEGORY_IS_DEFAULT` (422) for
any of the 9 seed-provisioned categories, and with `CATEGORY_IN_USE` (422)
when an active (non-soft-deleted) expense or any budget still references it
— both checked explicitly in `CategoryService` before the delete, never
inferred from the `ON DELETE RESTRICT` foreign key failing. `color`/`icon`/
`isDefault` exist on the `categories` table but are deliberately not
exposed through `CategoryView` (approved Phase 3.2 decision — `isDefault`
is used internally by the domain entity to enforce the delete rule, never
serialized). No migration was needed — every column CRUD needed already
existed. Phase 3.7 added `GET /categories/suggest?merchant=X` (see "Better
Categorization" below) to this same controller/module.

**Goal Management** (full CRUD as of Phase 3.3, Capability 4 of 7 in
`Capabilities-specification.md` — not a `Product-roadmap.md`-named
capability) — `GET/POST/PUT/DELETE /goals`, period-scoped like
`/budgets` (`month`/`year` query, defaults to current period). CRUD only,
deliberately: no `progress`, no `projectedCompletion`, no integration with
`ProjectionService`/Recommendations/Expenses/Budgets (approved Phase 3.3
scope). `type` is a free-form string (`VARCHAR(50)`), no taxonomy. Only
`targetAmount` is updatable after creation — `type`/`planningMonth`/
`planningYear` are immutable, same convention as `UpdateBudgetDto`. No
uniqueness constraint (multiple goals of the same `type` in the same period
are allowed). No migration was needed. No FK from any other table
references `goals` — it has zero coupling with Expense/Budget/Category.

**Recurring Expenses** (full CRUD + lazy materialization as of Phase 3.4 —
the first `Product-roadmap.md` Phase 2 feature, entered by explicit product
decision, not automatically) — `GET/POST/PUT/DELETE /recurring-expenses`
manages the template only (`categoryId`, `description`, `amount`,
`frequency` — only `"monthly"` supported, `startDate`, optional `merchant`/
`endDate`); `frequency`/`startDate` are immutable after creation, same
convention as Goal's `type`/period. Hard delete only (no `active` flag,
approved Decision #1) — deleting a template never removes the Expense rows
it already produced (`Expense.recurringExpenseId` uses `onDelete: SetNull`,
a deliberate deviation from this schema's usual `ON DELETE RESTRICT`).
Occurrences are never stored as a separate concept: `RecurringExpenseMaterializationService.ensureMaterialized(userId, month, year)`
lazily creates real, persisted `Expense` rows (tagged `source: 'recurring'`,
with `recurringExpenseId`/`occurrenceDate` set) the first time a period with
an eligible occurrence is queried — no scheduler, no background job
(approved Decision, explicitly forbidding cron/queues). Idempotent under
concurrent requests via a DB-level `@@unique([recurringExpenseId, occurrenceDate])`
constraint plus `createMany({ skipDuplicates: true })`, never an
app-level `if (!exists) create()`. A soft-deleted occurrence is never
re-materialized — the existence check spans both active and soft-deleted
rows. Wired into all 4 read paths that aggregate Expense data for a period
(approved Decision #2, necessary because `BudgetService`/`ProjectionService`/
`SimulationService` all read `ExpenseRepository` aggregates directly,
bypassing `ExpenseService`): `ExpenseService.list()` (only when both
`month`/`year` are given — an all-time listing skips materialization),
`BudgetService.calculateConsumption[Batch]()`, `ProjectionService.project()`,
`SimulationService.simulate()`. Monthly-only in this phase, with
day-of-month clamping to the target month's last valid day (no new date
library). `ExpenseView` deliberately does not expose `recurringExpenseId`/
`occurrenceDate`/`source` — a materialized occurrence is indistinguishable
from a manually-entered expense through every existing API (approved Phase
3.4 requirement).

**Financial Insights** (Capability 5, full read-only surface as of Phase
3.6 — the second `Product-roadmap.md` Phase 2 feature, mapped from
"Financial Reports") — three routes, matching what `API-specification.md`
had already sketched as "not implemented in this phase": `GET
/insights/monthly` (total spent, top 5 categories, spending trend vs the
previous period, budget health — `{withinLimitCount, approachingLimitCount,
exceededCount}` using the same 80% threshold as `BUDGET_WARNING`), `GET
/insights/categories` (every category's spending for a period, not just
budgeted ones, sorted highest first), and `GET /insights/weekly` (current
ISO week — Monday-Sunday — vs the previous week; the only non-month-scoped
period anywhere in this domain; no budget/goal data, since those concepts
are month-scoped). Nothing here is persisted — `InsightsService` composes
`ProjectionService` (for budget/goal figures) with two new
`ExpenseRepository` aggregates across *all* of a user's categories, not
just budgeted ones, since "where am I spending the most" must include
unbudgeted spending. `recommendations` reuses
`RecommendationService.generateForProjection()` unchanged — no new
recommendation type was introduced. Shipped with AI Layer exposure from
day one (`get_monthly_insights`, `get_category_breakdown`,
`get_weekly_insights` — see Phase 3.5's checklist rule below), unlike
Category/Goal/Recurring Expenses.

**Better Categorization** (as of Phase 3.7 — the third `Product-roadmap.md`
Phase 2 feature) — `GET /categories/suggest?merchant=X`, approved Option A:
no new domain entity, no persisted merchant→category mapping table.
`CategorySuggestionService` queries the user's own `Expense` history for
active expenses with a case-insensitive exact match on `merchant`, groups
by `categoryId`, and `suggestCategoryForMerchant()` (pure function,
`domain/category/category-suggestion.calculator.ts`) picks the most
frequent one. Returns `null` when there's no history for that merchant —
normal for a first-time merchant, not an error. Exposed to the AI as
`suggest_category_for_merchant`, with `Prompt-constitution.md` instructing
the agent to treat it as one signal among others, never an override —
conversational context still wins (a merchant usually Food should still
become Dating if the user says it was a date). "Behavior patterns" (the
fourth thing `Product-roadmap.md`'s Better Categorization bullet
mentions) was deliberately left out of scope — too vague to specify
without further product decisions. No frontend surface (approved scope
decision) — the REST endpoint exists for testability and consistency, same
justification as `/insights/weekly`.

**Spending Pace recommendation** (as of Phase 3.8 — the fourth `Product-roadmap.md`
Phase 2 feature, mapped from "Automatic Notifications") — no new capability,
route, table, or AI action. Extends the existing Recommendation Engine with
`SPENDING_PACE_WARNING`: `domain/planning/spending-pace.calculator.ts`
extrapolates month-to-date spend (daily burn rate × days in month) to detect
a trend toward missing the investment goal by month-end, while today's
static snapshot (`projectedInvestment`) still looks on track — the case
`GOAL_AT_RISK` cannot catch, since that only fires once the snapshot itself
has already fallen behind.
`domain/recommendation/recommendation-rules.ts`'s
`evaluateSpendingPaceRecommendation()` requires at least 5 days elapsed in
the period (avoids a single early-month expense producing noise) and never
fires alongside `GOAL_AT_RISK` for the same shortfall. Computed live inside
`RecommendationService.generateForProjection()`, which now takes the
current `PlanningPeriod` and skips pace evaluation entirely for any period
other than the one genuinely in progress right now. Reaches `GET
/planning/projection`, `GET /planning/safe-to-spend`, and `GET
/insights/monthly` — every existing caller of `generateForProjection` — and
the AI for free through the same `WithRecommendations` envelope mechanism
every other recommendation already uses. No frontend code change:
`RecommendationListComponent` maps only on `severity`, never `type`.
Resolves the "scheduler + delivery channel" blocker named in Phase 3.7's
"Suggested next phases" by sidestepping it — matches Recurring Expenses'
own precedent (lazy computation on read, not a background job).

**Category Corrections** (as of Phase 3.8 — the fifth `Product-roadmap.md`
Phase 2 feature, mapped from "Improved Conversations", reinterpreted
narrowly) — closes the gap between `docs/Agent-specification.md`'s
"Learning" section ("When the user manually changes a category, the agent
should register that feedback through backend tools") and the actual code:
nothing previously distinguished a category correction from any other
expense edit, and nothing persisted it. New `CategoryCorrection` domain
entity + `category_corrections` table (migration
`20260819231736_category_corrections`) — an append-only historical fact, no
update/delete path. `ExpenseService.update()` now captures the expense's
`categoryId` before mutating it and, only when `patch.categoryId` is both
present and different from that previous value, records a correction via
the new `CategoryCorrectionService` — never on `register()`.
`suggestCategoryForMerchant()` (Better Categorization, Phase 3.7) now takes
a second `correctionCounts` map alongside the existing history counts: when
any correction exists for a merchant, it wins outright over conflicting
passive expense-history majority (not blended/weighted — an explicit
correction is a stronger signal, full stop).
`CategorySuggestionResult`/`CategorySuggestion` gain an additive `source:
'correction' | 'history'` field so a caller can tell which signal actually
drove the answer. `onDelete: SetNull` on both `fromCategoryId`/
`toCategoryId` (deliberately mirroring `Expense.recurringExpenseId`'s own
precedent) means deleting a category is never blocked by old correction
rows — `CategoryService.delete()`'s existing `CATEGORY_IN_USE` check was
deliberately left untouched. Deliberately narrow scope, matching how Phase
3.7 itself was scoped: no new AI action (`suggest_category_for_merchant`
already benefits transparently, since it's the same tool), no frontend
surface, no "behavior patterns"/pattern-matching over corrections — that
stays exactly as out of scope as Phase 3.7 left it. This is *not* a reversal
of the Phase 1 "no persisted conversation history" decision — no message
content is ever stored; only a structured `(merchant, fromCategoryId,
toCategoryId)` fact.

## Cross-cutting

- **Recommendation Engine** — deterministic (`BUDGET_WARNING`, `BUDGET_EXCEEDED`, `GOAL_AT_RISK`, `SAFE_TO_SPEND`), surfaced via `recommendations` at the top of the response envelope on `GET /budgets`, `GET /planning/*`, `POST /simulations`. Not wired into `POST`/`PUT` on `/expenses` or `/budgets` (deliberate scoping decision).
- **AI Conversation Layer** — `POST /chat`, Claude Sonnet 5 via a replaceable `AiProviderPort`, closed 28-action capability whitelist (12 original + 12 added in Phase 3.5 for Category/Goal/Recurring Expense management + 3 added in Phase 3.6 for Financial Insights + 1 added in Phase 3.7 for Better Categorization — see "Important architectural decisions" below), bounded tool-use loop (`MAX_TOOL_ITERATIONS=3`), in-memory short-term conversation memory (no persistence).
- **Production hardening** — CORS (explicit origin, no wildcard), request context (`AsyncLocalStorage`-backed `requestId`/`correlationId`, returned as `X-Request-Id`/`X-Correlation-Id` headers), structured per-request logging, Idempotency-Key (`POST /expenses` and `POST /simulations`, in-memory, 24h TTL), Helmet, 1mb body limit, request timeouts (15s default / 100s on `/chat`), chat rate limiting (20 req/min/IP).
- **Contract stabilization** — standard envelope (`{success, data, recommendations, warnings}`) implemented and documented everywhere except `GET /health` (deliberate, permanent exception); consistent error-code table in `docs/observability.md`.

## Quality gate (this phase)

- Fresh-environment reproducibility verified end-to-end: `rm -rf node_modules` → `npm install` → migrate → seed → start → all main endpoints validated, using an isolated throwaway Postgres container (the real dev DB was never at risk).
- 213 automated tests passing (156 unit, 57 e2e), `tsc --noEmit` clean — as of Phase 1.8. Updated in Phase 3.2 to 258 (187 unit, 71 e2e) after Category Management's full CRUD. Updated in Phase 3.3 to 297 (210 unit, 87 e2e) after Goal Management's full CRUD. Updated in Phase 3.4 to 350 (252 unit, 98 e2e) after Recurring Expenses' full CRUD + lazy materialization. Updated in Phase 3.5 to 364 (265 unit, 99 e2e) after the AI capability whitelist expansion. Updated in Phase 3.6 to 388 (284 unit, 104 e2e) after Financial Insights. Updated in Phase 3.7 to 401 (293 unit, 108 e2e) after Better Categorization. Updated in Phase 3.8 to 430 (320 unit, 110 e2e) after Spending Pace recommendation + Category Corrections.
- Seed now provisions a usable non-empty starting state (realistic income/investment goal, 3 example budgets for the current period) instead of all-zero values.

---

# Pending / Not implemented

Explicitly out of scope for Phase 1, and each documented as such at the point a developer would first encounter it (not silent gaps):

- Real authentication (JWT/OAuth2/OpenID) — single env-configured user only.
- Multi-user support.
- Open Finance, WhatsApp, push notifications, real investment execution.
- Redis / any external cache or queue.
- Persisted conversation history.
- AI-conversation-specific observability (capability executed, prompt version, tool vs. business execution time breakdown) — `System-architecture.md`'s Observability section describes this; Phase 1.7 implemented only the HTTP-transport-layer subset (`docs/observability.md`).
- Distributed tracing / external metrics.

---

# Important architectural decisions

- **Layering is intact and verified**: `domain/` has zero framework imports (grep-verified), `application/` has zero direct Prisma/persistence calls, capabilities only orchestrate. One known, deliberate exception: `application/orchestrator/capability-orchestrator.ts` imports HTTP DTOs from `api/dto/` to validate AI-supplied tool parameters with the exact same rules as the HTTP layer — an intentional, unchanged coupling since the AI Conversation Layer phase, not new drift.
- **Envelope**: `{success, data, recommendations, warnings}` everywhere; `recommendations` always top-level, never nested; `warnings` reserved for future use, currently always `[]`; `GET /health` is a deliberate, permanent exception (bare `{status}`, matching standard health-check conventions).
- **Budget/Projection consumption is always calculated live** from active expenses — never stored, per `Domain-model.md`/`Database-design.md`.
- **Idempotency, rate limiting, and timeouts are per-route opt-in** (`@UseInterceptors`/`@UseGuards` on specific controllers), not global guards — deliberately scoped to avoid touching endpoints that don't need them.
- **In-memory-only state** (conversation memory, idempotency store) is an accepted Phase 1 limitation, not an oversight — no Redis, no multi-instance deployment yet, matching `Product-roadmap.md`'s "avoid building infrastructure before proving the need."
- **`Database-design.md`'s entity diagram includes a `Conversation` entity that was never implemented as a table** — an approved Phase 1 deviation (documented in `schema.prisma`'s header comment): conversation state is a domain concept only, living in-memory in the Conversation Service.
- **Timeout doesn't cancel in-flight work** — RxJS's `timeout()` stops listening but doesn't abort the underlying Prisma/Anthropic call; a timed-out write may still complete in the background. Documented limitation in `docs/observability.md`, interacts subtly with Idempotency-Key on retries.
- **The AI capability whitelist lagged three capabilities by 1-3 phases each** — Category Management (Phase 3.2), Goal Management (Phase 3.3), and Recurring Expenses (Phase 3.4) all shipped full CRUD + a UI without ever being added to `capability-actions.ts`, so the AI could not reach any of them despite the architecture's core premise (`System-architecture.md`: "Artificial Intelligence is the interface"). Phase 3.5 retrofitted all three in one pass (12 new actions: list/create/update/delete × 3) and added a standing rule to `CLAUDE.md`'s Implementation Workflow — "AI Layer exposure" is now an explicit, mandatory step of building any capability, not a later phase. This should not recur.
- **Financial Insights introduced the first non-month-scoped period in this domain** — `GET /insights/weekly` needed a real date-range concept (`ExpenseRepository.sumActiveAmountForDateRange`/`sumActiveAmountsByCategoriesForDateRange`) since every other period anywhere else in the codebase is `(month, year)`. "Week" is defined as the ISO week (Monday-Sunday) containing today, computed by `calculateIsoWeekRange()` in `domain/insights/insight.calculator.ts` — a deliberate, documented choice (not specified anywhere in the source-of-truth docs) since no other reasonable definition was already established. No budget/goal data is attached to the weekly view — those concepts are month-scoped by design, and inventing a week-scoped budget concept was explicitly out of scope.
- **Financial Insights reuses `RecommendationService.generateForProjection()` unchanged** — no new `RecommendationType` was introduced for "spending trend" or "anomaly" alerts. `Capabilities-specification.md`'s "detect anomalies" responsibility is interpreted as surfaced through `spendingTrend.byCategory`'s per-category change amounts (a category spending far more than last period is visible there), not as a separate alert type — keeps the closed `RecommendationType` union from growing for a feature the actual `Service-contracts.md` "Financial Insights Contract" doesn't call for.
- **`RecommendationService.generateForProjection()` now takes a required `PlanningPeriod` second parameter** (Phase 3.8) — needed so spending-pace evaluation can tell whether the period being viewed is the one genuinely in progress right now (extrapolation is meaningless for a past or future period). Both existing call sites (`FinancialPlanningCapability`, `FinancialInsightsCapability`) already had `period` in hand from `ProjectionService.project()`'s return value, so this was a signature change, not new plumbing. `generateForSimulation()` was deliberately left unchanged — simulations are hypothetical and not period-scoped the same way.
- **`onDelete: SetNull` on `CategoryCorrection.fromCategoryId`/`toCategoryId`** (Phase 3.8) — deliberately mirrors the existing `Expense.recurringExpenseId` precedent (a Phase 3.4 decision) rather than extending `CategoryService.delete()`'s `CATEGORY_IN_USE` check to cover corrections too. Deleting a category must never be blocked by old correction rows; a correction record survives (with one side nulled out) as a historical fact even after its category is gone. `PrismaCategoryCorrectionRepository.countByMerchantAndCategory()` filters out rows whose `toCategoryId` has been nulled — nothing left to suggest.
- **`backend/tsconfig.json` now sets `"types": ["node", "jest"]`** — found and fixed in Phase 3.2 (pre-existing since the frontend's Karma/Jasmine devDependencies were added around Phase 2.0/2.1, undetected until now because no phase between 2.0 and 3.1 touched or ran the backend test suite). Without this, TypeScript's automatic `@types/*` inclusion pulled in the npm workspace's root-hoisted `@types/jasmine` alongside `@types/jest`, and — non-deterministically, worse with a cold ts-jest cache — Jest-only matchers (`.rejects`, `.toMatchObject`, `.toHaveLength`, `.objectContaining`, `it.each`) failed to resolve on a large, seemingly arbitrary subset of spec files. Confirmed unrelated to any Category code (it reproduced on files with zero Category involvement, e.g. `logging.interceptor.spec.ts`). The one-line fix restricts global ambient type inclusion to exactly the two packages the backend actually uses.

---

# Suggested next phases

In rough priority order, none started:

1. ~~Frontend (Angular)~~ — done, Phases 2.0–3.3.
2. ~~Category Management (create/update/delete)~~ — done, Phase 3.2.
3. ~~Goal Management~~ — done, Phase 3.3.
4. ~~Recurring Expenses~~ — done, Phase 3.4 (`Product-roadmap.md` Phase 2).
5. ~~AI capability whitelist expansion~~ — done, Phase 3.5.
6. ~~Financial Insights~~ (Capability 5 / "Financial Reports" in `Product-roadmap.md`'s Phase 2) — done, Phase 3.6.
7. ~~Better Categorization~~ (Option A — merchant-history suggestion, no new domain entity) — done, Phase 3.7.
8. ~~Automatic Notifications~~ (Spending Pace recommendation — extends the Recommendation Engine, no scheduler/delivery channel) and ~~Improved Conversations~~ (Category Corrections — persists the "Learning" policy's correction fact, not chat history) — done, Phase 3.8, closing issue #7's architecture decision and every `Product-roadmap.md` Phase 2 feature.
9. **AI-conversation-specific observability** — capability/tool/business execution time, prompt version tracking, per `System-architecture.md`'s full Observability vision.
10. **Real authentication** — only once there's an actual reason to move beyond the single-user model (per `Product-roadmap.md`'s "avoid building infrastructure before proving the need").
