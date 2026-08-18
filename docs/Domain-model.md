# ANANKE

# Domain Model

**Version:** 1.0

**Status:** Draft

---

# Purpose

This document defines the business domain of Ananke.

It establishes the core entities, their responsibilities, relationships and invariants.

The domain model is the source of truth for business logic.

Database design must be derived from this document.

---

# Design Philosophy

The domain should represent financial concepts.

Not database tables.

Not API endpoints.

Not screens.

Every entity exists because it represents something meaningful to the business.

---

# Core Domain

The core domain of Ananke is:

**Financial Decision Making**

Everything else supports this purpose.

---

# Ubiquitous Language

The following terms must be used consistently throughout the project.

Expense

A financial outflow recorded by the user.

Budget

A monthly spending limit assigned to a category.

Category

A logical grouping of expenses.

Goal

A measurable financial objective defined by the user.

Projection

An estimate of the user's financial outcome based on current data.

Recommendation

An actionable insight generated from deterministic financial data.

Simulation

A hypothetical financial scenario that does not modify persisted data.

Conversation

A sequence of user interactions.

Capability

A business action exposed to the AI.

---

# Domain Entities

## User

Represents the owner of all financial data.

Responsibilities

Owns budgets.

Owns expenses.

Owns goals.

Owns preferences.

Owns conversations.

A User cannot exist without a financial profile.

---

## Financial Profile

Represents the user's financial configuration.

Contains:

Monthly income.

Investment target.

Preferred currency.

Current planning period.

Budget configuration.

Recurring expenses.

Exactly one Financial Profile exists per user.

---

## Budget

Represents the monthly spending limit of a category.

Properties

Category

Monthly Limit

Current Consumption

Remaining Amount

Planning Period

Status

A Budget does not store transactions.

Budgets are calculated from expenses.

---

## Category

Represents the classification of an expense.

Examples

Transportation

Dating

Entertainment

Health

Shopping

Housing

Bills

Food

Emergency

Other

Categories own budgets.

Expenses belong to categories.

---

## Expense

Represents a single financial event.

Properties

Description

Amount

Date

Merchant

Category

Payment Method

Source

Notes

Status

Every Expense belongs to exactly one Category.

Every Expense belongs to exactly one User.

---

## Goal

Represents a measurable financial objective.

Examples

Invest R$2,000 monthly.

Reduce Uber expenses.

Save for a vacation.

A Goal must be measurable.

A Goal must have a current progress.

---

## Projection

Represents the expected financial outcome.

Examples

Expected investment.

Expected remaining balance.

Expected category consumption.

Projection is always calculated.

Projection is never stored permanently.

---

## Recommendation

Represents a financial suggestion.

Examples

Reduce Uber spending.

You can still spend R$120.

Buying this item reduces your investment goal.

Recommendations are transient.

Recommendations are generated.

Recommendations are never persisted.

---

## Simulation

Represents a hypothetical scenario.

Simulation never modifies financial data.

Simulation always returns:

Expected projection.

Expected goal impact.

Expected budget impact.

---

# Aggregates

## User Aggregate

Root

User

Contains

Financial Profile

Goals

Budgets

Preferences

---

## Expense Aggregate

Root

Expense

Contains

Merchant

Category

Metadata

---

## Budget Aggregate

Root

Budget

Contains

Consumption

Limits

Planning Period

---

# Value Objects

Money

Immutable.

Always represented using currency.

Planning Period

Month

Year

Category Name

Strongly typed.

Percentage

Used for progress calculations.

Projection Result

Investment

Remaining Budget

Expected Balance

Warnings

---

# Relationships

User

↓

Financial Profile

↓

Budgets

↓

Categories

↓

Expenses

↓

Projection

↓

Recommendations

Goals consume projections.

Recommendations consume projections.

Expenses affect budgets.

Budgets affect projections.

Projections affect recommendations.

---

# Business Invariants

The following rules must always be true.

Every Expense belongs to exactly one User.

Every Expense belongs to exactly one Category.

Every Budget belongs to exactly one Planning Period.

Budget consumption is calculated.

Budget consumption is never manually edited.

Projection is calculated.

Projection is never manually stored.

Recommendations never change financial data.

Simulations never persist changes.

Goals never modify expenses.

Expenses may modify projections.

---

# Domain Events

The following business events exist.

ExpenseRegistered

ExpenseUpdated

ExpenseDeleted

BudgetExceeded

BudgetUpdated

GoalUpdated

ProjectionGenerated

RecommendationGenerated

SimulationExecuted

PlanningPeriodStarted

PlanningPeriodClosed

These events will be useful for future automations.

---

# Domain Services

Expense Service

Registers expenses.

Budget Service

Calculates budgets.

Projection Service

Calculates future financial state.

Simulation Service

Runs hypothetical scenarios.

Recommendation Service

Generates actionable insights.

Goal Service

Tracks financial goals.

---

# Bounded Contexts

Financial Management

Expenses

Budgets

Goals

Conversation

AI interaction

Recommendations

Insights

Future Open Finance

Bank synchronization

Future Notifications

Alerts

Scheduled messages

Future Analytics

Reports

Charts

Statistics

---

# Domain Rules

A Budget cannot exist without a Category.

A Goal cannot exist without a Financial Profile.

A Projection cannot exist without financial data.

Recommendations depend on Projections.

Expenses are immutable historical events.

Deleting an Expense should be exceptional.

Updating an Expense should preserve audit history.

---

# Future Domain Extensions

Subscriptions

Installments

Assets

Liabilities

Investment Portfolio

Net Worth

Cash Flow

Open Finance Accounts

Shared Budgets

Family Profiles

Credit Cards

Invoices

Bank Accounts

---

# Final Principle

The domain models financial reality.

The database stores it.

The API exposes it.

The AI explains it.

Only the domain defines what is true.
