# ANANKE

# API Changelog

**Status:** Draft

---

# Purpose

Tracks contract changes, added endpoints, and notable decisions across the
backend's development. Organized by phase, not by calendar date — every
phase below was built within the same development timeline, so date headers
would imply a multi-day history that doesn't reflect how the work actually
happened.

---

## Phase 1 — Foundation

### Added
- Project scaffold (NestJS, Prisma, PostgreSQL, Docker Compose).
- Standard response envelope (`{success, data, recommendations, warnings}`) and global error filter.
- Single-user middleware (`SINGLE_USER_ID`) — no authentication in this phase.
- `GET /health`.

---

## Phase 1 — Expense Management

### Added
- `Expense` domain entity (soft delete via `deletedAt`), `ExpenseService`, `ExpenseManagementCapability`.
- `POST /expenses`, `PUT /expenses/{id}`, `DELETE /expenses/{id}`, `GET /expenses`.

---

## Phase 1 — Budget Management

### Added
- `Budget` domain entity, `BudgetService`, `BudgetManagementCapability`.
- `GET /budgets`, `POST /budgets`, `PUT /budgets/{id}`.

### Decisions
- Budget consumption is always calculated live from active expenses — never stored.

---

## Phase 1 — Financial Profile

### Added
- `FinancialProfile` entity, `FinancialProfileService`, `UserConfigurationCapability`.
- `GET /profile`, `PUT /profile`.

---

## Phase 1 — Financial Planning

### Added
- `ProjectionService`, `FinancialPlanningCapability`.
- `GET /planning/projection`, `GET /planning/safe-to-spend`.

---

## Phase 1 — Purchase Simulation

### Added
- `SimulationService`, `PurchaseSimulationCapability`.
- `POST /simulations`.

### Decisions
- `affordable` and `projectedGoals.goalPreserved` are independent fields — a purchase can be affordable while still missing the investment goal.
- Simulation never persists data and always runs against the current planning period.

---

## Phase 1 — Recommendation Engine

### Added
- Deterministic Recommendation Engine (`BUDGET_WARNING`, `BUDGET_EXCEEDED`, `GOAL_AT_RISK`, `SAFE_TO_SPEND`), wired into `GET /budgets`, `GET /planning/projection`, `GET /planning/safe-to-spend`, `POST /simulations`.

### Changed
- Removed the ad-hoc `warnings: string[]` stopgap previously returned by Planning responses, replaced by structured `recommendations` at the envelope's top level.

---

## Phase 1 — AI Conversation Layer

### Added
- `AiProviderPort` abstraction, `ClaudeAiProvider`, `FakeAiProvider` (test double).
- `CapabilityOrchestrator` — closed whitelist of 12 actions the AI may invoke.
- `ConversationService` — bounded tool-use loop (`MAX_TOOL_ITERATIONS = 3`), in-memory short-term conversation memory (no persisted history).
- `POST /chat`.

### Fixed
- Anthropic SDK errors raised before a request is even sent (e.g. missing/invalid API key) were a plain `Error`, not `Anthropic.APIError` — the original catch block let them fall through as a generic `500 INTERNAL_ERROR` instead of `503 AI_PROVIDER_UNAVAILABLE`. Fixed by treating any non-`DomainException` error in `ClaudeAiProvider` as provider-unavailable.

---

## Phase 1.5 — Backend Hardening

### Added
- CORS, configurable via `FRONTEND_URL` (single explicit origin, no wildcard).
- `GET /categories` (read-only).
- Explicit Anthropic client timeout (`ANTHROPIC_TIMEOUT_MS`, default 30000ms).
- Chat rate limiting — 20 requests/minute/IP on `POST /chat` only (`@nestjs/throttler`).
- `RATE_LIMIT_EXCEEDED` error code.

### Changed
- `POST /expenses` and `PUT /expenses/{id}` responses now include `updatedBudget` and `updatedProjection` (previously `{expenseId}` and a bare `ExpenseView`), recalculated from the expense's own `occurredAt` period — not "today's" period.
- Budget consumption queries batched into a single grouped aggregate (`ExpenseRepository.sumActiveAmountsByCategories`) instead of one query per budget, in `BudgetManagementCapability.list()` and `ProjectionService.project()`.
- A blank/whitespace-only AI response is no longer treated as a valid answer — falls back to the existing fallback message immediately instead of being shown to the user.

---

## Phase 1.6 — API Contract Stabilization

### Changed
- `docs/API-specification.md` and `docs/Service-contracts.md` updated to match what is actually implemented: `POST/PUT /expenses` response shape, full `SimulationResult` shape, the real (simpler) response envelope in place of the never-built `ContractResponse<TResult>` sketch, `/health`'s envelope exception documented explicitly, `GET /categories` documented (with POST/PUT/DELETE marked as not-yet-implemented).

### Removed
- Dead `ChatRequest` type in `application/contracts/chat.contracts.ts` — declared but never used anywhere (`ChatMessageDto` is what's actually used at the HTTP boundary).

### Added
- `docs/frontend-integration-checklist.md` — practical reference for the Angular frontend (auth state, CORS, envelope rules, endpoint list, known naming inconsistency between `investmentGoal`/`investmentTarget`).
- `docs/api-changelog.md` — this file.
- `test/api-contract.e2e-spec.ts` — dedicated contract-shape regression suite, distinct from the existing business-behavior e2e suites.
