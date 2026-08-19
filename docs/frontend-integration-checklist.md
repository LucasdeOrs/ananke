# ANANKE

# Frontend Integration Checklist

**Version:** 1.0

**Status:** Draft

---

# Purpose

This document is a practical companion to API-specification.md and
Service-contracts.md, written for whoever builds the Angular frontend. It
lists what is actually available to consume today, and calls out anything
that could otherwise be surprising.

It does not redefine any contract — it only points at what already exists.

---

# Authentication

Phase 1 has no real authentication.

* No login screen is needed.
* No token is issued or required.
* Every request is served as a single, env-configured user
  (`SINGLE_USER_ID`) — the backend stamps this automatically via
  server-side middleware.
* The `Authorization: Bearer <token>` header documented in
  API-specification.md's "Standard Headers" is aspirational for a future
  multi-user version; it is not read or required today.

---

# CORS

The backend only accepts cross-origin requests from a single, explicit
origin — configured via the `FRONTEND_URL` environment variable on the
backend (defaults to `http://localhost:4200` in development). There is no
wildcard (`*`) origin. A production deployment must set `FRONTEND_URL` to the
frontend's real origin, or requests will be rejected by the browser.

---

# Response envelope

Every endpoint except `GET /health` returns the same envelope.

Success:

```json
{
  "success": true,
  "data": {},
  "recommendations": [],
  "warnings": []
}
```

Error:

```json
{
  "success": false,
  "errors": [
    { "code": "INVALID_AMOUNT", "message": "Amount must be greater than zero.", "field": "amount" }
  ]
}
```

Rules the frontend can rely on:

* `recommendations` is always at the top level, a sibling of `data` — never
  nested inside it, no matter which endpoint produced it. Treat it as a
  cross-cutting UI concern (banners, warnings, badges), independent from
  how you render `data`.
* `warnings` exists for future compatibility. Every endpoint currently
  returns `warnings: []`. Do not build UI around it yet — there is nothing
  to show.
* `errors[].field` is present only for validation-style errors tied to a
  specific request field; don't assume it's always there.
* `GET /health` is the one exception — it returns a bare
  `{ "status": "healthy" }`, not the envelope above. Don't run it through a
  shared envelope-unwrapping interceptor without special-casing it.

---

# Known naming inconsistency: `investmentGoal` vs `investmentTarget`

The same underlying value — the user's monthly investment target — appears
under two different field names depending on which endpoint you're reading:

* `investmentGoal` — on `GET/PUT /profile` (`ProfileView`), because it's a
  user-configured setting there.
* `investmentTarget` — on `GET /planning/projection`, `GET
  /planning/safe-to-spend`, and `POST /simulations` (`ProjectionResult` /
  `SimulationResult`), because those endpoints report it as part of a
  calculated projection.

This is not a bug and not two different values — it's the same number,
named differently depending on whether the endpoint is describing
configuration or a calculation. It was deliberately not renamed to avoid an
unnecessary contract change; if the frontend needs a single display name,
pick one at the presentation layer rather than expecting the backend field
names to converge.

---

# Rate limiting

`POST /chat` is limited to 20 requests per minute per IP (the only endpoint
that calls the paid Anthropic API). Exceeding it returns:

```json
{ "success": false, "errors": [{ "code": "RATE_LIMIT_EXCEEDED", "message": "..." }] }
```

No other endpoint is rate-limited.

---

# Endpoints available

Base URL: `/api/v1`. All monetary values are integers in the smallest
currency unit (see API-specification.md "Monetary Values").

## Expenses

| Method | Path | Notes |
|---|---|---|
| `GET` | `/expenses` | Query: `month`, `year`, `categoryId`, `limit` (default 50, max 100), `offset` |
| `POST` | `/expenses` | Returns `{expense, updatedBudget, updatedProjection}` — see API-specification.md |
| `PUT` | `/expenses/{expenseId}` | Same response shape as POST |
| `DELETE` | `/expenses/{expenseId}` | Soft delete; returns `data: null` |

## Budgets

| Method | Path | Notes |
|---|---|---|
| `GET` | `/budgets` | Query: `month`, `year`, `categoryId`. Consumption is always calculated live, never stored |
| `POST` | `/budgets` | Fails with `BUDGET_ALREADY_EXISTS` if one already exists for the category/period |
| `PUT` | `/budgets/{budgetId}` | Updates the limit only |

## Profile

| Method | Path | Notes |
|---|---|---|
| `GET` | `/profile` | Single profile, no `:id` |
| `PUT` | `/profile` | Partial update — only send the fields changing |

## Planning

| Method | Path | Notes |
|---|---|---|
| `GET` | `/planning/projection` | Query: `month`, `year` (default current period) |
| `GET` | `/planning/safe-to-spend` | Same query params |

## Simulation

| Method | Path | Notes |
|---|---|---|
| `POST` | `/simulations` | Nothing is persisted; always simulates against the current period |

## Recommendations

Not a separate endpoint — surfaced via the `recommendations` array in the
envelope of `GET /budgets`, `GET /planning/projection`, `GET
/planning/safe-to-spend`, and `POST /simulations`. `POST`/`PUT` on
`/expenses` and `/budgets` do not generate recommendations in this phase.

## Chat

| Method | Path | Notes |
|---|---|---|
| `POST` | `/chat` | Body: `{"message": "..."}` (max 2000 chars). Rate-limited, see above. No streaming — returns the complete reply. No persisted history — short-term memory only, lost on backend restart |

## Categories

| Method | Path | Notes |
|---|---|---|
| `GET` | `/categories` | Returns `{categories: [{id, name}]}` |
| `POST` | `/categories` | Body: `{"name": "..."}` (required, max 50 chars). `409 CATEGORY_ALREADY_EXISTS` on duplicate name |
| `PUT` | `/categories/{categoryId}` | Partial update, same pattern as `PUT /profile`. `404 CATEGORY_NOT_FOUND`, `409 CATEGORY_ALREADY_EXISTS` |
| `DELETE` | `/categories/{categoryId}` | Hard delete, `200`/`data: null`. `404 CATEGORY_NOT_FOUND`, `422 CATEGORY_IS_DEFAULT` (one of the 9 seed categories), `422 CATEGORY_IN_USE` (referenced by an active expense or any budget) |
| `GET` | `/categories/suggest` | Query: `merchant` (required). Returns `{merchant, categoryId, occurrences, totalMatches, source}` (`source` is `"correction"` or `"history"`, Phase 3.8), or `data: null` when there's no history for that merchant yet (not an error) |

`color`/`icon`/`isDefault` are never returned — the response shape is always `{id, name}`.

`GET /categories/suggest` exists for the AI (`suggest_category_for_merchant`)
and for testability — no frontend page consumes it (approved Phase 3.7
scope decision, same reasoning as `/insights/weekly`).

## Goals

| Method | Path | Notes |
|---|---|---|
| `GET` | `/goals` | Query: `month`, `year` (default current period, same convention as `/budgets`). Returns `{goals: [{id, type, targetAmount, planningMonth, planningYear}]}` |
| `POST` | `/goals` | Body: `{"type": "...", "targetAmount": N, "planningMonth"?, "planningYear"?}`. `type` free-form, max 50 chars, no taxonomy |
| `PUT` | `/goals/{goalId}` | Body: `{"targetAmount": N}` only — `type`/`planningMonth`/`planningYear` are immutable after creation. `404 GOAL_NOT_FOUND` |
| `DELETE` | `/goals/{goalId}` | Hard delete, `200`/`data: null`. `404 GOAL_NOT_FOUND`. No "in use" check — nothing else references a goal |

CRUD only — no `progress`, no `projectedCompletion`, no integration with any other endpoint's data.

## Recurring Expenses

| Method | Path | Notes |
|---|---|---|
| `GET` | `/recurring-expenses` | No filter/pagination. Returns `{recurringExpenses: [{id, categoryId, description, merchant?, amount, frequency, startDate, endDate?}]}` |
| `POST` | `/recurring-expenses` | Body: `{"categoryId", "description", "amount", "frequency", "startDate", "merchant"?, "endDate"?}`. `frequency` only accepts `"monthly"` in this phase. `404 CATEGORY_NOT_FOUND` |
| `PUT` | `/recurring-expenses/{recurringExpenseId}` | Body: any of `categoryId`/`description`/`amount`/`merchant`/`endDate` — `frequency`/`startDate` are immutable after creation, never accepted here. `404 RECURRING_EXPENSE_NOT_FOUND`, `404 CATEGORY_NOT_FOUND` |
| `DELETE` | `/recurring-expenses/{recurringExpenseId}` | Hard delete, `200`/`data: null`. `404 RECURRING_EXPENSE_NOT_FOUND`. Expense rows already materialized from this template are kept, not cascaded |

This endpoint manages the template only. Occurrences are never created
directly — they're materialized lazily on the backend as real `Expense`
rows the first time a period with an eligible occurrence is queried through
`GET /expenses`, `GET /budgets`, `GET /planning/*`, or `POST /simulations`.
A materialized occurrence looks exactly like a manually-entered expense
everywhere else in the API (`ExpenseView` never exposes which template
produced it) — there is nothing extra to render on the Expenses page for
it.

## Insights

| Method | Path | Notes |
|---|---|---|
| `GET` | `/insights/monthly` | Query: `month`, `year` (default current period). Returns `{period, totalSpent, topCategories, spendingTrend, budgetHealth}` + top-level `recommendations` |
| `GET` | `/insights/categories` | Same query. Returns `{period, categories}` — every category, not just budgeted ones, sorted highest first |
| `GET` | `/insights/weekly` | No query params — always the current ISO week (Monday-Sunday). Returns `{period: {weekStart, weekEnd}, totalSpent, topCategories, spendingTrend}`. No `budgetHealth`, no recommendations — budgets/goals are month-scoped |

Read-only, nothing here is ever created/updated/deleted. `topCategories` is
capped at 5; use `/insights/categories` for the full list.
`spendingTrend.changePercent` (and each category's) is `null` when there's
no previous-period spending to compare against — render that as "—" or
similar, never as 0%.

---

# Out of scope for this phase

Not available to build against yet: Open Finance, WhatsApp, push
notifications, multi-user accounts, real investment execution, persisted
chat history. Building UI for any of these should wait for their own
backend phase.
