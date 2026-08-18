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

# Current Development Phase

Current phase:

Phase 2 - Intelligent Assistant (docs/Product-roadmap.md)

Phase 1 - Personal MVP is complete: Expense Management, Budget Management,
Financial Profile, AI Conversation, Purchase Simulation, Basic
Recommendations. Two capabilities were also built beyond the original MVP
scope: Category Management and Goal Management.

Phase 2 features:

- Recurring Expenses — done.
- Financial Insights, Better Categorization, Automatic Notifications,
  Improved Conversations — not started.

Do not start a new Phase 2 feature without an explicit product decision.

This section states only the current phase. Task-level status lives in the
"Ananke Roadmap" GitHub Project board (backlog, priority, in-progress work)
and in docs/backend-status.md (the authoritative, current implementation
snapshot) — update those as work happens, and update the phase name here
only when the phase itself changes. This is what the previous version of
this section got wrong: it was never updated after Phase 1 shipped, so it
silently went stale for multiple later phases. Do not repeat that.