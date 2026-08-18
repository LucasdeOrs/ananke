# ANANKE

# Capabilities Specification

**Version:** 1.0

**Status:** Draft

---

# Purpose

This document defines the business capabilities available within Ananke.

Capabilities are the only operations exposed to the AI.

The AI never interacts directly with repositories, services or database objects.

Every user request must be resolved by selecting one or more capabilities.

---

# Design Principles

Capabilities represent business intentions.

They do not represent technical implementations.

A capability may internally execute dozens of services.

From the AI perspective, it is a single business action.

---

# Capability Lifecycle

Every capability follows the same execution flow.

1. Receive structured request

↓

2. Validate input

↓

3. Execute business rules

↓

4. Persist changes (if necessary)

↓

5. Recalculate projections

↓

6. Generate recommendations

↓

7. Return structured result

The AI only receives the final result.

---

# Capability 1

## Expense Management

Purpose

Manage all user expenses.

Responsibilities

Register expenses.

Update expenses.

Delete expenses.

Categorize expenses.

Validate information.

Trigger recalculations.

Generate financial impact.

Supported User Requests

"I spent R$35."

"I bought coffee."

"I paid an Uber."

"I entered the wrong amount."

"Delete my last purchase."

Business Rules

Expenses are immutable historical events whenever possible.

Edits should preserve an audit trail.

Deleting expenses should be exceptional.

Outputs

Expense created.

Updated budgets.

Updated projections.

Recommendations.

---

# Capability 2

## Budget Management

Purpose

Manage monthly budgets.

Responsibilities

Create budgets.

Update limits.

Retrieve budgets.

Track consumption.

Detect exceeded budgets.

Supported Requests

"How much do I have left?"

"Increase my Uber budget."

"Show all my budgets."

Outputs

Budget state.

Remaining balance.

Consumption percentage.

Warnings.

---

# Capability 3

## Purchase Simulation

Purpose

Predict the financial impact of hypothetical purchases.

Responsibilities

Receive hypothetical expense.

Run deterministic simulation.

Calculate future projections.

Calculate goal impact.

Generate recommendations.

Supported Requests

"Can I buy this?"

"What if I spend R$800?"

"Can I afford a Playstation?"

Outputs

Projected balance.

Projected investment.

Budget impact.

Recommendation.

Nothing is persisted.

---

# Capability 4

## Goal Management

Purpose

Manage user financial goals.

Responsibilities

Create goals.

Update goals.

Track progress.

Evaluate completion.

Supported Requests

"My goal is to invest R$2,000."

"Change my goal."

"How close am I?"

Outputs

Goal state.

Current progress.

Expected completion.

---

# Capability 5

## Financial Insights

Purpose

Transform financial data into actionable information.

Responsibilities

Generate summaries.

Identify spending patterns.

Highlight trends.

Detect anomalies.

Generate recommendations.

Supported Requests

"Summarize my month."

"Where am I spending the most?"

"What should I improve?"

Outputs

Insights.

Charts (future).

Recommendations.

Patterns.

---

# Capability 6

## Financial Planning

Purpose

Help users plan future financial decisions.

Responsibilities

Estimate available spending.

Forecast monthly outcome.

Estimate future investments.

Recommend safe spending limits.

Supported Requests

"How much can I still spend?"

"Will I reach my investment goal?"

"How much is safe to spend this weekend?"

Outputs

Forecast.

Safe spending limit.

Projection.

Recommendations.

---

# Capability 7

## User Configuration

Purpose

Manage user preferences.

Responsibilities

Investment goal.

Monthly income.

Budget categories.

Recurring expenses.

Currency.

Language.

Planning preferences.

Supported Requests

"My salary changed."

"Create a Dating category."

"My investment goal is now R$2,500."

Outputs

Updated configuration.

Recalculated projections.

---

# Capability Selection

The AI must determine the user's intent before selecting capabilities.

Examples

"I spent R$40."

↓

Expense Management

---

"Can I buy this?"

↓

Purchase Simulation

---

"How much is left?"

↓

Budget Management

---

"What should I improve?"

↓

Financial Insights

---

"My salary increased."

↓

User Configuration

↓

Financial Planning

---

# Chaining Capabilities

A single request may require multiple capabilities.

Example

"My salary increased to R$5,000. Can I increase my Dating budget?"

Execution

User Configuration

↓

Budget Management

↓

Financial Planning

↓

Financial Insights

The AI only coordinates.

It never executes business logic.

---

# Capability Priority

When multiple capabilities are possible:

1. Preserve financial correctness.

2. Minimize user effort.

3. Prefer deterministic execution.

4. Ask clarification only when necessary.

---

# Error Handling

Capabilities return structured errors.

The AI translates them into natural language.

Capabilities never generate conversational text.

---

# Capability Independence

Capabilities must never depend directly on each other.

Communication happens through the domain layer.

This guarantees loose coupling.

---

# Future Capabilities

Open Finance

Bank Accounts

Installments

Invoices

Investments

Shared Budgets

Family Accounts

Receipt OCR

Voice Commands

Calendar Planning

Subscription Tracking

Financial Reports

Notifications

Tax Reports

---

# Success Criteria

A capability is considered well designed when:

It has a single responsibility.

It exposes business behavior instead of technical details.

It is deterministic.

It is independently testable.

It can evolve without impacting other capabilities.

---

# Final Principle

The AI decides **what** the user wants.

Capabilities decide **how** the system fulfills that request.

The user should never know which capability was executed.

The experience should feel like a single intelligent conversation.
