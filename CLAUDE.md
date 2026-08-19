# Ananke - Development Instructions

## Project Overview

Ananke is an AI Financial Decision Agent.

The purpose of Ananke is to help users make better financial decisions by providing clarity about the consequences of their actions.

The system is not a bank and does not control user decisions.

The AI explains.
The Decision Engine calculates.
The Database stores facts.

---

# Source of Truth

Before making architectural decisions, always consult:

1. docs/Vision.md
2. docs/PRD.md
3. docs/Agent-specification.md
4. docs/System-architecture.md
5. docs/Domain-model.md
6. docs/Capabilities-specification.md
7. docs/Service-contracts.md
8. docs/Database-design.md
9. docs/API-specification.md
10. docs/Prompt-constitution.md
11. docs/Product-roadmap.md

Also useful, generated during development (not original source-of-truth
docs, but kept current every phase):

- docs/backend-status.md — current backend implementation snapshot.
- docs/frontend-architecture.md — current frontend implementation snapshot.
- docs/frontend-integration-checklist.md — what the frontend can build against today.

These documents define the official project decisions.

Do not contradict them without explaining why.

---

# Development Principles

Always prioritize:

- simplicity;
- maintainability;
- clean architecture;
- separation of responsibilities;
- testability.

Avoid:

- unnecessary dependencies;
- premature optimization;
- overengineering;
- changing architecture without approval.

---

# Architecture Rules

Business logic must never exist in:

- Controllers;
- API routes;
- AI prompts;
- Database models.

Business logic belongs to:

- Domain layer;
- Application services;
- Decision Engine.

---

# Code Organization

Follow the architecture defined in System-architecture.md.

Respect separation between:

- Domain;
- Application;
- Infrastructure;
- API;
- AI Layer.

---

# Database Rules

The database stores facts.

Do not store calculated values unless explicitly defined.

Financial calculations must happen in the Decision Engine.

Use migrations for all schema changes.

Never modify production databases manually.

---

# AI Rules

The AI Agent must:

- never invent financial data;
- never perform calculations itself;
- always use capabilities;
- explain consequences instead of making decisions.

Follow docs/Prompt-constitution.md.

---

# Implementation Workflow

Before implementing a new feature:

1. Read related documentation.
2. Explain your understanding.
3. Present the implementation plan.
4. Wait for approval.

Do not immediately write code for large features.

---

# Capability Completeness Checklist

A capability is not done until all of the following exist — not as separate
future phases, as part of the same one:

1. Domain layer (entity, repository port).
2. Application layer (service, capability class, contracts).
3. Persistence (Prisma repository, migration).
4. REST API (controller, DTOs, module).
5. Frontend (store, form/list, page, route, nav entry).
6. **AI Layer** — added to the capability whitelist
   (`application/orchestrator/capability-actions.ts`) and dispatched in
   `CapabilityOrchestrator`. Ananke is AI-native (System-architecture.md:
   "Artificial Intelligence is the interface") — a capability the AI cannot
   reach is not a finished capability, it's a REST API with a UI bolted on.
7. Tests for all of the above, docs updated (backend-status.md,
   frontend-architecture.md, API-specification.md as applicable).

Category Management, Goal Management, and Recurring Expenses all shipped
without step 6, across three separate phases, before Phase 3.5 went back and
retrofitted all three at once. That retrofit is the reason this checklist
exists — treat step 6 as no more optional than step 4 or step 5 from now on.

---

# Testing

Every business rule must have tests.

Prefer:

- unit tests for domain logic;
- integration tests for workflows;
- API tests for contracts.

---

# Git Rules

Commits should be:

- small;
- focused;
- descriptive.

Use conventional commits.

Examples:

feat: add expense registration capability

fix: correct budget calculation

docs: update database design

---

# Branch & PR Convention

Direct commits to `main` are for repo/process setup only (like the
standardization work that introduced this section) — from here on, every
feature, fix, or refactor gets its own branch and PR.

Branch naming: `<type>/<short-description>`, using the same conventional
commit types as above (`feat/`, `fix/`, `chore/`, `docs/`, `refactor/`,
`test/`). Examples:

feat/financial-insights

fix/budget-consumption-rounding

chore/update-dependencies

Workflow:

1. Branch off `main`.
2. Commit as work progresses — commits on the branch don't need to be
   perfect; CI (see .github/workflows/ci.yml) runs on every push to the PR
   anyway.
3. Open a PR into `main`. CI (tsc, unit tests, e2e tests, lint, build) must
   pass before merge.
4. Squash-merge into `main` — one clean, conventional-commit-formatted
   commit per feature, keeping `main`'s history exactly as focused as the
   Git Rules above already ask for.

Claude opens and pushes to PRs but never merges one autonomously — merging
is always an explicit, separate action taken (or requested) by the human
reviewing it.

---

# Current Development Phase

Current phase:

Phase 2 - Intelligent Assistant (docs/Product-roadmap.md)

Phase 1 - Personal MVP is complete: Expense Management, Budget Management,
Financial Profile, AI Conversation, Purchase Simulation, Basic
Recommendations. Two capabilities were also built beyond the original MVP
scope: Category Management and Goal Management.

Phase 2 features:

- Recurring Expenses, Financial Insights, Better Categorization — done.
- Automatic Notifications, Improved Conversations — done (Phase 3.8,
  closing the architecture decision issue #7 raised): Notifications shipped
  as a Spending Pace recommendation extending the existing Recommendation
  Engine, not a scheduler/delivery channel; Improved Conversations shipped
  as Category Corrections — persisting the "Learning" policy's correction
  fact (docs/Agent-specification.md), not a reversal of the "no persisted
  conversation history" decision. See docs/backend-status.md's Phase 3.8
  entry for the full reasoning.

All Phase 2 features are now done. The next phase needs an explicit product
decision (see docs/backend-status.md's "Suggested next phases").

This section states only the current phase. Task-level status lives in the
"Ananke Roadmap" GitHub Project board (backlog, priority, in-progress work)
and in docs/backend-status.md (the authoritative, current implementation
snapshot) — update those as work happens, and update the phase name here
only when the phase itself changes. This is what the previous version of
this section got wrong: it was never updated after Phase 1 shipped, so it
silently went stale for multiple later phases. Do not repeat that.