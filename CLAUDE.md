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
3. docs/Agent-Specification.md
4. docs/System-Architecture.md
5. docs/Domain-Model.md
6. docs/Capabilities.md
7. docs/Service-Contracts.md
8. docs/Database-Design.md
9. docs/API-Specification.md
10. docs/Prompt-Constitution.md
11. docs/Roadmap.md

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

Follow the architecture defined in System-Architecture.md.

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

Follow docs/Prompt-Constitution.md.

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

Phase 1 - Personal MVP

Focus:

- Expense Management
- Budget Management
- Financial Profile
- AI Conversation
- Purchase Simulation
- Basic Recommendations

Do not implement future roadmap features unless explicitly requested.