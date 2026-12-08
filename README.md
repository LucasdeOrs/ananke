# Ananke

**An AI financial decision agent.** Ananke helps people decide *before* they spend: you talk to it in plain language, and it registers expenses, checks budgets and simulates purchases, then explains what each decision does to your month and your goals.

> The AI explains. The Decision Engine calculates. The database stores facts.

## Why it's built this way

Most finance apps tell you what you already spent. Ananke is designed around the decision that comes before the purchase, and around one rule: **the language model never touches the numbers.**

- **The model can only act through a closed whitelist.** Claude reaches the system through tool/function calling, and the only tools it can call are the 28 actions in [`capability-actions.ts`](backend/src/application/orchestrator/capability-actions.ts) (register an expense, simulate a purchase, get the safe-to-spend amount, and so on). There is no path from the model to a repository, a service or the database.
- **All calculations live in a deterministic engine.** Budget consumption, projections, safe-to-spend and recommendations are computed in the domain and application layers, never in a prompt. Every financial value the AI says comes from a backend capability.
- **Simulations never write data.** "Can I afford this?" runs the numbers without persisting anything.
- **The database stores facts, not results.** Derived values such as budget consumption are recalculated live, never stored.

The agent's behaviour is defined in a written [Prompt Constitution](docs/Prompt-constitution.md) and [Agent Specification](docs/Agent-specification.md).

## What it does today

| Capability | Examples |
| --- | --- |
| Expense management | Register, edit and delete expenses in natural language or through the UI |
| Budgets | Monthly budgets per category, with consumption calculated live |
| Purchase simulation | "Can I buy this?" — affordability and goal impact, without saving anything |
| Financial planning | End-of-month projection and safe-to-spend amount |
| Insights | Monthly summary, category breakdown, weekly trends |
| Categories, goals, recurring expenses | Full CRUD, all also reachable by the AI |
| Better categorization | Category suggestion from merchant history, with user corrections remembered |
| Spending pace | Recommendation when spending runs ahead of the month |

Phases 1 and 2 of the [product roadmap](docs/Product-roadmap.md) are complete. The current implementation snapshot is in [`docs/backend-status.md`](docs/backend-status.md).

## Architecture

```
frontend/   Angular 18 + Angular Material — chat and management screens
backend/    NestJS + Prisma + PostgreSQL
  ├── api/              REST controllers and DTOs (no business logic)
  ├── application/      services, capabilities and the AI capability orchestrator
  ├── domain/           entities and business rules (the Decision Engine)
  ├── infrastructure/   Prisma repositories, configuration
  └── ai/               Claude provider, system prompt builder, conversation service
```

Business logic never lives in controllers, prompts or database models. The full design is in [`docs/System-architecture.md`](docs/System-architecture.md).

## Stack

TypeScript · NestJS 11 · Prisma · PostgreSQL 16 · Angular 18 · Anthropic Claude API (tool use) · Jest · Docker Compose · GitHub Actions

## How it's built

The project is specification-driven: 18 documents in [`docs/`](docs) — vision, PRD, domain model, capabilities, API contracts, database design, prompt constitution and roadmap — are the source of truth, and are updated in every phase.

Every capability ships complete in one phase: domain, application service, persistence with migration, REST API, frontend, **AI whitelist entry** and tests. CI runs type-checking, unit tests, end-to-end tests against a real PostgreSQL, lint and build on every pull request.

## Running locally

Requirements: Node.js 22, Docker (for PostgreSQL). An Anthropic API key is optional — without it, every endpoint works except the chat.

```bash
docker compose up -d          # PostgreSQL on port 5433
npm install                   # also generates the Prisma client
npm run db:migrate:deploy
npm run db:seed
npm run dev:backend
npm run dev:frontend          # http://localhost:4200
```

Environment variables and full setup details: [`docs/development-setup.md`](docs/development-setup.md).

## Status

Personal project, in active development. Built by [Lucas de Oliveira](https://www.linkedin.com/in/lucasdeoliveira-angular).
