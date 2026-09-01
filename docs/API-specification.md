# ANANKE

# API Specification

**Version:** 1.0

**Status:** Draft

---

# Purpose

This document defines the HTTP API exposed by the Ananke backend.

The API is responsible for exposing the capabilities defined in the Service Contracts.

It must remain thin.

Business rules belong to the Decision Engine.

---

# General Principles

* RESTful API
* JSON payloads
* UTF-8 encoding
* UTC timestamps
* UUID identifiers
* Versioned endpoints

Base URL

```text
/api/v1
```

---

# Authentication

Version 1

Authentication will use a single API Key.

Future versions may support:

* JWT
* OAuth2
* OpenID Connect

Every authenticated request identifies exactly one user.

---

# Standard Headers

Request

```http
Content-Type: application/json
Accept: application/json
Authorization: Bearer <token>
X-Correlation-Id: <optional, client-supplied>
Idempotency-Key: <optional, only honored on POST /expenses and POST /simulations>
```

Response

```http
X-Request-Id: <uuid, generated per request>
X-Correlation-Id: <uuid, echoes the request header if sent, generated otherwise>
```

`X-Request-Id`/`X-Correlation-Id` are returned on every response, success or
error alike. They exist purely for tracing/debugging (see
`docs/observability.md`) and are never part of the JSON envelope body.

---

# Standard Success Response

```json
{
  "success": true,
  "data": {},
  "recommendations": [],
  "warnings": []
}
```

`recommendations` always appears at the top level of the envelope — a sibling of `data`, never nested inside it — regardless of which endpoint produced them. It is generated exclusively by the Recommendation Engine (see Service-contracts.md); the API layer never adds to it.

`warnings` is reserved for future use (non-financial, non-blocking notices distinct from `recommendations`). Every endpoint currently returns `warnings: []`. No endpoint populates it yet.

The one exception to this envelope is `GET /api/v1/health` — see Health Check below.

---

# Standard Error Response

```json
{
  "success": false,
  "errors": [
    {
      "code": "INVALID_AMOUNT",
      "message": "Amount must be greater than zero."
    }
  ]
}
```

---

# Expenses

## Create Expense

POST

```text
/api/v1/expenses
```

Request

```json
{
  "description": "Uber",
  "amount": 3200,
  "categoryId": "uuid",
  "occurredAt": "2026-08-05T18:30:00Z"
}
```

Response

```json
{
  "success": true,
  "data": {
    "expense": {
      "id": "uuid",
      "description": "Uber",
      "amount": 3200,
      "categoryId": "uuid",
      "merchant": null,
      "paymentMethod": null,
      "occurredAt": "2026-08-05T18:30:00Z",
      "notes": null,
      "createdAt": "2026-08-05T18:31:02Z",
      "updatedAt": "2026-08-05T18:31:02Z"
    },
    "updatedBudget": {
      "id": "uuid",
      "categoryId": "uuid",
      "planningMonth": 8,
      "planningYear": 2026,
      "limitAmount": 50000,
      "consumedAmount": 3200,
      "remainingAmount": 46800,
      "utilization": 6.4,
      "status": "within_limit"
    },
    "updatedProjection": {
      "period": { "month": 8, "year": 2026 },
      "monthlyIncome": 500000,
      "investmentTarget": 100000,
      "totalSpent": 3200,
      "remainingBalance": 496800,
      "projectedInvestment": 496800,
      "categories": []
    }
  },
  "recommendations": [],
  "warnings": []
}
```

`updatedBudget` and `updatedProjection` are always present and always recalculated from the expense's own `occurredAt` period — never "today's" period, so a backdated expense reflects the month it actually belongs to. `updatedBudget` is `null` when no budget exists for that category/period; not every category has one.

---

## Update Expense

PUT

```text
/api/v1/expenses/{expenseId}
```

Response

Same shape as Create Expense above — `{expense, updatedBudget, updatedProjection}`, recalculated for the (possibly changed) category/period after the update.

---

## Delete Expense

DELETE

```text
/api/v1/expenses/{expenseId}
```

---

## List Expenses

GET

```text
/api/v1/expenses
```

Supported query parameters

* month
* year
* categoryId
* limit
* offset

---

# Budgets

## Create Budget

POST

```text
/api/v1/budgets
```

Request

```json
{
  "categoryId": "uuid",
  "limitAmount": 50000,
  "planningMonth": 8,
  "planningYear": 2026
}
```

`planningMonth`/`planningYear` are optional, defaulting to the current period. Fails with `BUDGET_ALREADY_EXISTS` (409) if one already exists for the category/period.

Response

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "categoryId": "uuid",
    "planningMonth": 8,
    "planningYear": 2026,
    "limitAmount": 50000,
    "consumedAmount": 0,
    "remainingAmount": 50000,
    "utilization": 0,
    "status": "within_limit"
  },
  "recommendations": [],
  "warnings": []
}
```

---

## List Budgets

GET

```text
/api/v1/budgets
```

Supported query parameters

* month
* year
* categoryId

Response

```json
{
  "success": true,
  "data": {
    "budgets": [
      {
        "id": "uuid",
        "categoryId": "uuid",
        "planningMonth": 8,
        "planningYear": 2026,
        "limitAmount": 50000,
        "consumedAmount": 32000,
        "remainingAmount": 18000,
        "utilization": 64,
        "status": "within_limit"
      }
    ],
    "totalBudget": 50000,
    "remainingBudget": 18000,
    "utilization": 64
  },
  "recommendations": [],
  "warnings": []
}
```

`consumedAmount`/`remainingAmount`/`utilization`/`status` are always calculated live from active expenses — never stored. `recommendations` may include `BUDGET_WARNING` (≥80% utilization) or `BUDGET_EXCEEDED`.

---

## Update Budget

PUT

```text
/api/v1/budgets/{budgetId}
```

Request

```json
{
  "limitAmount": 60000
}
```

Response

Same shape as a single item in List Budgets' `data.budgets[]` above — the updated budget with freshly calculated consumption.

---

# Categories

**Full CRUD as of Phase 3.2.** The 9 categories provisioned by
`prisma/seed.ts` are marked `isDefault` internally — never exposed in the
response — and can be renamed but never deleted.

GET

```text
/api/v1/categories
```

Response

```json
{
  "success": true,
  "data": {
    "categories": [
      { "id": "uuid", "name": "Food" },
      { "id": "uuid", "name": "Transportation" }
    ]
  },
  "recommendations": [],
  "warnings": []
}
```

`color`/`icon`/`isDefault` exist on the persistence model but are
deliberately not exposed here (approved Phase 3.2 decision).

POST

```text
/api/v1/categories
```

Request

```json
{ "name": "Groceries" }
```

`name` is required, max 50 characters. Response is the created category
(`{id, name}`), 201. Fails with `CATEGORY_ALREADY_EXISTS` (409, `field:
"name"`) if a category with that name already exists for the user.

PUT

```text
/api/v1/categories/{categoryId}
```

Request

```json
{ "name": "Food & Drink" }
```

Partial update — same shape as `PUT /profile`. Response is the updated
category, 200. Fails with `CATEGORY_NOT_FOUND` (404) if the category
doesn't exist, or `CATEGORY_ALREADY_EXISTS` (409, `field: "name"`) if the
new name collides with another category. A default (`isDefault`) category
may be renamed.

DELETE

```text
/api/v1/categories/{categoryId}
```

Hard delete — `data: null`, 200 (matching `DELETE /expenses`'s convention).
Fails with `CATEGORY_NOT_FOUND` (404) if the category doesn't exist,
`CATEGORY_IS_DEFAULT` (422) if it's one of the 9 seed-provisioned
categories, or `CATEGORY_IN_USE` (422) if any active (non-soft-deleted)
expense or any budget still references it. A category referenced only by
soft-deleted expenses can be deleted.

GET

```text
/api/v1/categories/suggest
```

**Better Categorization (Phase 3.7).** Query: `merchant` (required). Returns
the category the user has used most often for that merchant, based on
their own past expenses (case-insensitive exact match, no fuzzy matching).

Response when history exists

```json
{
  "success": true,
  "data": { "merchant": "Uber", "categoryId": "uuid", "occurrences": 7, "totalMatches": 8, "source": "history" },
  "recommendations": [],
  "warnings": []
}
```

Response when there's no history for this merchant yet (not an error)

```json
{
  "success": true,
  "data": null,
  "recommendations": [],
  "warnings": []
}
```

`occurrences` is how many times this exact category was used for this
merchant; `totalMatches` is the total number of past expenses for this
merchant across every category. This is a signal for classification, not a
rule — it's the only input to Better Categorization approved for Phase 3.7
(Option A); no merchant→category mapping is persisted anywhere.

`source` (Phase 3.8) is `"correction"` when the user has ever explicitly
recategorized an expense for this merchant (`PUT /expenses/:id` with a
different `categoryId`) — that always wins outright over conflicting
expense-history majority — or `"history"` when it's a plain majority-vote
suggestion with no correction on record.

---

# Goals

**Full CRUD as of Phase 3.3.** CRUD only, deliberately — no `progress`, no
`projectedCompletion`, no integration with Financial Planning,
Recommendations, Expenses, or Budgets. `type` is a free-form string
(max 50 characters), with no taxonomy.

GET

```text
/api/v1/goals
```

Query: `month`, `year` (both optional, default to the current period —
same convention as `/budgets`).

Response

```json
{
  "success": true,
  "data": {
    "goals": [
      { "id": "uuid", "type": "vacation", "targetAmount": 200000, "planningMonth": 8, "planningYear": 2026 }
    ]
  },
  "recommendations": [],
  "warnings": []
}
```

POST

```text
/api/v1/goals
```

Request

```json
{ "type": "vacation", "targetAmount": 200000 }
```

`type` required (max 50 chars), `targetAmount` required (positive integer,
smallest currency unit). `planningMonth`/`planningYear` optional, default
to the current period. Response is the created goal, 201.

PUT

```text
/api/v1/goals/{goalId}
```

Request

```json
{ "targetAmount": 250000 }
```

Only `targetAmount` is updatable — `type`/`planningMonth`/`planningYear`
are immutable after creation. Response is the updated goal, 200. Fails
with `GOAL_NOT_FOUND` (404) if the goal doesn't exist.

DELETE

```text
/api/v1/goals/{goalId}
```

Hard delete — `data: null`, 200 (same convention as `DELETE /expenses` and
`DELETE /categories`). Fails with `GOAL_NOT_FOUND` (404) if the goal
doesn't exist. No "in use" check — nothing else references a goal.

---

# Recurring Expenses

**Full CRUD as of Phase 3.4** (the first `Product-roadmap.md` Phase 2
feature). This manages the template only — no occurrence is ever created
directly through this API. Occurrences are materialized lazily, as real
`Expense` rows, the first time a period with an eligible occurrence is
queried through `GET /expenses`, `GET /budgets`, `GET /planning/*`, or
`POST /simulations` — there is no endpoint that triggers materialization
on its own, and no scheduler/background job. A materialized occurrence is
indistinguishable from a manually-entered expense through every existing
API (it appears in `GET /expenses` and counts toward budget/projection
consumption exactly like any other expense).

GET

```text
/api/v1/recurring-expenses
```

No filter, no pagination — templates are few by nature.

Response

```json
{
  "success": true,
  "data": {
    "recurringExpenses": [
      {
        "id": "uuid",
        "categoryId": "uuid",
        "description": "Netflix",
        "merchant": "Netflix Inc.",
        "amount": 4990,
        "frequency": "monthly",
        "startDate": "2026-01-10T00:00:00.000Z",
        "endDate": null
      }
    ]
  },
  "recommendations": [],
  "warnings": []
}
```

POST

```text
/api/v1/recurring-expenses
```

Request

```json
{
  "categoryId": "uuid",
  "description": "Netflix",
  "amount": 4990,
  "frequency": "monthly",
  "startDate": "2026-01-10T00:00:00.000Z"
}
```

`categoryId`, `description` (max 255 chars), `amount` (positive integer,
smallest currency unit), `frequency`, and `startDate` (ISO 8601) are
required; `merchant` (max 255 chars) and `endDate` (ISO 8601) are optional.
`frequency` only accepts `"monthly"` in this phase — any other value fails
with `VALIDATION_ERROR` (400). Response is the created template, 201.
Fails with `CATEGORY_NOT_FOUND` (404) if the category doesn't exist.

PUT

```text
/api/v1/recurring-expenses/{recurringExpenseId}
```

Request

```json
{ "amount": 5990 }
```

`categoryId`, `description`, `amount`, `merchant`, `endDate` are all
optional and independently updatable. `frequency`/`startDate` are never
accepted here — immutable after creation (same convention as `type`/
`planningMonth`/`planningYear` on `PUT /goals`). Response is the updated
template, 200. Fails with `RECURRING_EXPENSE_NOT_FOUND` (404) if it doesn't
exist, or `CATEGORY_NOT_FOUND` (404) if the new `categoryId` doesn't exist.

DELETE

```text
/api/v1/recurring-expenses/{recurringExpenseId}
```

Hard delete — `data: null`, 200 (same convention as `DELETE /goals` and
`DELETE /categories`). Fails with `RECURRING_EXPENSE_NOT_FOUND` (404) if it
doesn't exist. Expense rows the template already materialized are kept —
their `recurringExpenseId` is set to `null`, not cascaded — so deleting a
template only stops future occurrences from being generated, it never
erases history.

---

# Financial Planning

GET

```text
/api/v1/planning/projection
```

Supported query parameters (both optional, default to the current period)

* month
* year

Response

```json
{
  "success": true,
  "data": {
    "period": { "month": 8, "year": 2026 },
    "monthlyIncome": 500000,
    "investmentTarget": 100000,
    "totalSpent": 120000,
    "remainingBalance": 380000,
    "projectedInvestment": 380000,
    "categories": [
      {
        "categoryId": "uuid",
        "limitAmount": 50000,
        "consumedAmount": 32000,
        "remainingAmount": 18000,
        "utilization": 64,
        "status": "within_limit"
      }
    ]
  },
  "recommendations": [],
  "warnings": []
}
```

GET

```text
/api/v1/planning/safe-to-spend
```

Same query parameters as above.

Response

```json
{
  "success": true,
  "data": {
    "period": { "month": 8, "year": 2026 },
    "safeSpendingLimit": 280000,
    "projectedInvestment": 380000,
    "projectedBalance": 380000,
    "confidence": "high"
  },
  "recommendations": [],
  "warnings": []
}
```

`confidence` is `"low"` when `monthlyIncome` is not configured (0), `"medium"` when income is configured but no budgets exist yet, `"high"` otherwise. Projection is always calculated live — never persisted.

---

# Simulations

POST

```text
/api/v1/simulations
```

Request

```json
{
  "amount": 250000,
  "description": "PlayStation 5"
}
```

Response

```json
{
  "success": true,
  "data": {
    "amount": 250000,
    "description": "PlayStation 5",
    "categoryId": "uuid",
    "affordable": true,
    "before": {
      "totalSpent": 120000,
      "remainingBalance": 380000,
      "projectedInvestment": 380000,
      "safeSpendingLimit": 280000
    },
    "after": {
      "totalSpent": 370000,
      "remainingBalance": 130000,
      "projectedInvestment": 130000,
      "safeSpendingLimit": 30000
    },
    "projectedBudget": {
      "categoryId": "uuid",
      "limitAmount": 300000,
      "consumedBefore": 20000,
      "consumedAfter": 270000,
      "remainingBefore": 280000,
      "remainingAfter": 30000,
      "utilizationBefore": 6.67,
      "utilizationAfter": 90,
      "statusBefore": "within_limit",
      "statusAfter": "within_limit",
      "willExceed": false
    },
    "projectedInvestment": 130000,
    "projectedGoals": {
      "investmentTarget": 100000,
      "projectedInvestmentBefore": 380000,
      "projectedInvestmentAfter": 130000,
      "goalShortfall": 0,
      "goalPreserved": true
    },
    "financialImpact": {
      "balanceChange": -250000,
      "investmentChange": -250000,
      "budgetUtilizationChange": 83.33
    }
  },
  "recommendations": [],
  "warnings": []
}
```

`projectedBudget` is `null` when the simulation is not tied to a category, or the category has no budget for the current period. `affordable` (can the user pay for it) and `projectedGoals.goalPreserved` (does it still meet the investment target) are deliberately independent — a purchase can be affordable while missing the goal, or vice versa. Nothing here is persisted; the simulation always runs against the current planning period.

---

# Insights

**Full read-only surface as of Phase 3.6** (Capability 5 — the second
`Product-roadmap.md` Phase 2 feature, mapped from "Financial Reports").
Nothing here is ever persisted or mutated.

GET

```text
/api/v1/insights/monthly
```

Query: `month`, `year` (both optional, default to the current period, same
convention as `/planning/*`).

Response

```json
{
  "success": true,
  "data": {
    "period": { "month": 8, "year": 2026 },
    "totalSpent": 500000,
    "topCategories": [
      { "categoryId": "uuid", "amount": 300000, "percentageOfTotal": 60 }
    ],
    "spendingTrend": {
      "currentTotal": 500000,
      "previousTotal": 400000,
      "changeAmount": 100000,
      "changePercent": 25,
      "byCategory": [
        { "categoryId": "uuid", "currentAmount": 300000, "previousAmount": 200000, "changeAmount": 100000, "changePercent": 50 }
      ]
    },
    "budgetHealth": {
      "totalBudgets": 4,
      "withinLimitCount": 2,
      "approachingLimitCount": 1,
      "exceededCount": 1,
      "totalBudgeted": 800000,
      "totalConsumed": 650000
    }
  },
  "recommendations": [],
  "warnings": []
}
```

`topCategories` is limited to the top 5, includes categories with no budget
configured (total spending, not just budgeted spending), and is sorted
highest first. `changePercent` is `null` wherever there is no
previous-period baseline to compare against (rather than an infinite or
invented percentage). `budgetHealth`'s `approachingLimitCount` uses the same
80% utilization threshold as the `BUDGET_WARNING` recommendation.
`recommendations` reuses the same Recommendation Engine as `/planning/*`
for this period — no new recommendation type exists for Insights.

GET

```text
/api/v1/insights/categories
```

Same query as above. Response is `{period, categories: [...]}` — the same
per-category shape as `topCategories` above, but the full list (not
truncated to 5).

GET

```text
/api/v1/insights/weekly
```

No query parameters — always the current ISO week (Monday-Sunday
containing today). Response

```json
{
  "success": true,
  "data": {
    "period": { "weekStart": "2026-08-17", "weekEnd": "2026-08-23" },
    "totalSpent": 42000,
    "topCategories": [
      { "categoryId": "uuid", "amount": 42000, "percentageOfTotal": 100 }
    ],
    "spendingTrend": { "currentTotal": 42000, "previousTotal": 35000, "changeAmount": 7000, "changePercent": 20 }
  },
  "recommendations": [],
  "warnings": []
}
```

No `budgetHealth`, no recommendations — budgets and goals are month-scoped
concepts and don't apply at week granularity.

---

# Financial Profile

GET

```text
/api/v1/profile
```

PUT

```text
/api/v1/profile
```

Fields

* monthlyIncome
* investmentGoal
* currency
* timezone

---

# Chat

POST

```text
/api/v1/chat
```

Request

```json
{
  "message": "Posso gastar 100 reais com transporte hoje?"
}
```

`message` is required, 1-2000 characters. Rate-limited to 20 requests/minute per IP (see `docs/observability.md`) — exceeding it returns `429` with code `RATE_LIMIT_EXCEEDED`.

Response

```json
{
  "success": true,
  "data": {
    "message": "Sim, essa compra cabe no seu orçamento de Transporte este mês."
  },
  "recommendations": [],
  "warnings": []
}
```

No streaming — the complete reply is returned in one response. No persisted history — short-term conversation memory only (last 10 turns), lost on backend restart. The AI never calculates or accesses the database directly; every number it states comes from a capability call made through the Capability Orchestrator (see System-architecture.md).

---

# Health Check

GET

```text
/api/v1/health
```

Response

```json
{
  "status": "healthy"
}
```

**This endpoint is intentionally excluded from the Standard Success Response
envelope** — no `success`/`data`/`recommendations`/`warnings` wrapper, matching
common health-check conventions (load balancers, container orchestrators, and
uptime probes expect a minimal body, not a business-response envelope). This
is a deliberate, permanent exception, not an oversight.

---

# HTTP Status Codes

200 OK

201 Created

204 No Content

400 Bad Request

401 Unauthorized (reserved for a future authenticated version — not used in this phase)

403 Forbidden (reserved for a future authenticated version — not used in this phase)

404 Not Found

408 Request Timeout (see `docs/observability.md` — 15s default, 100s on `POST /chat`)

409 Conflict

413 Payload Too Large (request body exceeds 1mb)

422 Validation Error

429 Too Many Requests (`POST /chat` only, see Idempotency/Rate limiting)

500 Internal Server Error

503 Service Unavailable (AI provider failure — `AI_PROVIDER_UNAVAILABLE`/`AI_PROVIDER_REFUSAL`)

---

# Pagination

Collection endpoints support:

```text
limit

offset
```

Default limit

50

Maximum limit

100

---

# Date Format

All timestamps must use ISO-8601.

Example

```text
2026-08-05T18:45:00Z
```

---

# Monetary Values

All monetary values are stored and transferred as integers representing the smallest currency unit.

Example

```text
R$ 12.50

↓

1250
```

---

# Idempotency

Supported today on:

```text
POST /api/v1/expenses
POST /api/v1/simulations
```

```http
Idempotency-Key: abc123
```

A repeated request with the same key (scoped per user) is not re-executed —
the previously computed result is returned verbatim. No key means normal
behavior (no deduplication). See `docs/observability.md` for implementation
details and known limitations (in-memory, 24h TTL, no request-body equality
check, no concurrency lock).

Not yet supported on other mutation endpoints (`PUT`/`DELETE /expenses`,
`POST`/`PUT /budgets`, `PUT /profile`).

---

# Versioning Strategy

Current version

```text
v1
```

Breaking changes require:

```text
v2
```

No breaking changes are allowed within the same version.

---

# Non-Goals

The API does not expose:

* SQL models
* Internal services
* AI prompts
* Business calculations
* Decision Engine internals

It only exposes business capabilities.

---

# Final Principle

The API is a transport layer.

It exposes capabilities.

It does not contain business logic.

The Decision Engine remains the single source of financial behavior.
