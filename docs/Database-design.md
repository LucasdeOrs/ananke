# ANANKE

# Database Design

**Version:** 1.0

**Status:** Draft

---

# Purpose

This document defines the relational database structure of Ananke.

The database is the single source of truth for all persistent financial information.

The schema is derived from the Domain Model and must remain independent from the AI implementation.

---

# Design Principles

The database must be:

* Relational
* Normalized
* Auditable
* Deterministic
* Scalable
* Easy to migrate

Business logic belongs to the Decision Engine.

The database is responsible only for persistence.

---

# Database Technology

**Database:** PostgreSQL

**ORM:** Prisma (planned)

**Migration Tool:** Prisma Migrate

**ID Format:** UUID v4

**Timezone:** UTC

**Currency Storage:** Integer (smallest currency unit)

Example:

```
R$ 10.50

Stored as:

1050
```

This prevents floating-point precision issues.

---

# Entity Relationship Diagram

```text
User
 │
 ├── FinancialProfile
 │
 ├── Budget
 │      │
 │      └── Category
 │              │
 │              └── Expense
 │
 ├── Goal
 │
 └── Conversation
```

---

# Tables

## users

Stores the application users.

Columns

| Column     | Type         | Notes       |
| ---------- | ------------ | ----------- |
| id         | UUID         | Primary Key |
| name       | VARCHAR(100) | Nullable    |
| created_at | TIMESTAMP    |             |
| updated_at | TIMESTAMP    |             |

---

## financial_profiles

Stores user financial settings.

| Column          | Type        |
| --------------- | ----------- |
| id              | UUID        |
| user_id         | UUID        |
| monthly_income  | INTEGER     |
| investment_goal | INTEGER     |
| currency        | VARCHAR(10) |
| timezone        | VARCHAR(50) |
| created_at      | TIMESTAMP   |
| updated_at      | TIMESTAMP   |

Relationship

One Financial Profile per User.

---

## categories

Stores expense categories.

| Column     | Type        |
| ---------- | ----------- |
| id         | UUID        |
| user_id    | UUID        |
| name       | VARCHAR(50) |
| color      | VARCHAR(20) |
| icon       | VARCHAR(50) |
| is_default | BOOLEAN     |
| created_at | TIMESTAMP   |
| updated_at | TIMESTAMP   |

Examples

Transportation

Dating

Shopping

Health

Entertainment

Food

Housing

Emergency

Bills

Other

---

## budgets

Monthly budget per category.

| Column         | Type      |
| -------------- | --------- |
| id             | UUID      |
| user_id        | UUID      |
| category_id    | UUID      |
| planning_month | SMALLINT  |
| planning_year  | SMALLINT  |
| limit_amount   | INTEGER   |
| created_at     | TIMESTAMP |
| updated_at     | TIMESTAMP |

Budget consumption is calculated from expenses.

It is never persisted.

---

## expenses

Stores all registered expenses.

| Column         | Type           |
| -------------- | -------------- |
| id             | UUID           |
| user_id        | UUID           |
| category_id    | UUID           |
| description    | VARCHAR(255)   |
| merchant       | VARCHAR(255)   |
| amount         | INTEGER        |
| payment_method | VARCHAR(50)    |
| occurred_at    | TIMESTAMP      |
| source         | VARCHAR(50)    |
| notes          | TEXT           |
| created_at     | TIMESTAMP      |
| updated_at     | TIMESTAMP      |
| deleted_at     | TIMESTAMP NULL |

Soft delete is preferred.

---

## goals

Stores user financial goals.

| Column         | Type        |
| -------------- | ----------- |
| id             | UUID        |
| user_id        | UUID        |
| type           | VARCHAR(50) |
| target_amount  | INTEGER     |
| planning_month | SMALLINT    |
| planning_year  | SMALLINT    |
| created_at     | TIMESTAMP   |
| updated_at     | TIMESTAMP   |

---

## conversations

Stores AI conversation metadata.

| Column     | Type        |
| ---------- | ----------- |
| id         | UUID        |
| user_id    | UUID        |
| platform   | VARCHAR(50) |
| started_at | TIMESTAMP   |
| updated_at | TIMESTAMP   |

Conversation messages are intentionally not stored in this version.

---

# Relationships

```
User

1 → 1 Financial Profile

1 → N Categories

1 → N Budgets

1 → N Expenses

1 → N Goals

1 → N Conversations

Category

1 → N Expenses

Category

1 → N Budgets
```

---

# Indexes

Recommended indexes

users(id)

expenses(user_id)

expenses(category_id)

expenses(occurred_at)

budgets(user_id)

budgets(planning_month, planning_year)

goals(user_id)

categories(user_id)

---

# Constraints

Financial Profile

Exactly one profile per user.

Category

Category names must be unique per user.

Budget

One budget per:

User

Category

Month

Year

Expense

Amount must be greater than zero.

Goal

Target amount must be greater than zero.

---

# Audit Strategy

Every table contains:

created_at

updated_at

Soft deletion is preferred for financial entities.

Future versions may include a dedicated audit log.

---

# Naming Conventions

Tables

snake_case

Plural names

Columns

snake_case

Foreign Keys

<entity>_id

Primary Keys

id

Booleans

Prefix with "is_"

Examples

is_default

is_active

---

# Data Integrity Rules

Deleting a category with expenses is not allowed.

Deleting a user should cascade only when explicitly requested.

Expenses cannot exist without a category.

Budgets cannot exist without a category.

Goals cannot exist without a user.

Financial Profile is mandatory.

---

# Performance Guidelines

Queries should prioritize indexes.

Large reports should use aggregation queries.

Avoid storing calculated values.

Always calculate projections in the Decision Engine.

---

# Migration Strategy

Schema changes must be managed using versioned migrations.

Direct database modifications are prohibited.

Each migration must be reversible whenever possible.

---

# Future Tables

The following tables are planned for future versions.

bank_accounts

credit_cards

credit_card_invoices

installments

subscriptions

notifications

attachments

receipts

investment_accounts

assets

liabilities

recurring_expenses

audit_logs

open_finance_connections

---

# Final Principle

The database stores facts.

The Decision Engine interprets those facts.

The AI explains those interpretations.

No financial truth should exist outside the database.
