# ANANKE

**Version:** 0.1.0

**Status:** Draft

**Author:** Lucas de Oliveira + ChatGPT

---

# Product Requirements Document (PRD)

## 1. Vision

Ananke is an AI-powered Financial Decision Agent.

Unlike traditional finance applications that focus on tracking historical expenses, Ananke is designed to help users make better financial decisions before spending money.

The product should behave like a trusted financial advisor that understands the user's financial goals, current situation and spending habits, providing proactive guidance instead of passive reports.

Ananke should become the first place a user goes before making a purchase.

---

# 2. Mission

Help users spend intentionally while consistently achieving their financial goals.

The system should continuously answer one question:

> "Can I afford this without compromising my goals?"

---

# 3. Product Philosophy

Traditional finance apps answer:

* How much did I spend?

Ananke answers:

* Can I spend this?
* What happens if I buy this?
* Will I still reach my investment goal?
* Is this purchase aligned with my monthly plan?

Ananke is a decision assistant.

Not a finance tracker.

---

# 4. Product Principles

These principles are non-negotiable.

## Principle 1

AI never performs financial calculations.

Every calculation must be deterministic and executed by backend services.

---

## Principle 2

AI never invents values.

Every value shown to the user must originate from the database.

---

## Principle 3

Every answer must help the user make a better decision.

If the response does not influence a decision, it probably should not exist.

---

## Principle 4

Conversation should feel natural.

The user should never need to use commands.

Examples:

"I bought lunch."

"Can I buy this?"

"How much do I still have?"

"What happens if I spend R$300?"

---

## Principle 5

The system should prioritize simplicity over completeness.

If two solutions exist, choose the one requiring less effort from the user.

---

# 5. Target User

Phase 1:

Single user (Lucas).

No authentication.

No multi-user support.

No organizations.

No teams.

---

Future:

Individual users.

Families.

Couples.

Small businesses.

---

# 6. Product Goals

The product must:

* Reduce impulsive spending.
* Increase investment consistency.
* Reduce financial anxiety.
* Make budgeting effortless.
* Eliminate manual spreadsheets.
* Require minimal user interaction.

---

# 7. Non Goals

Version 1 will NOT include:

* Investments management
* Bank integrations
* Open Finance
* OCR receipts
* Credit score
* Tax reports
* Invoice scanning
* Multi-currency
* Multiple users
* Subscription detection
* Automatic budgeting
* Cryptocurrency support

---

# 8. User Goals

The user wants to know:

How much can I still spend?

Can I buy this?

Will I still achieve my investment goal?

Where am I spending too much?

How much is left in each category?

How much have I spent this month?

---

# 9. Core Concepts

## Monthly Budget

Each category has a predefined monthly limit.

Example:

Uber → R$450

Dating → R$450

Entertainment → R$250

Emergency → R$300

---

## Monthly Goal

The user defines a monthly investment target.

Example:

Invest R$2,000 every month.

Every recommendation should respect this goal.

---

## Projection

The system continuously estimates:

Expected investments.

Remaining spending capacity.

Budget consumption.

---

## Categories

Every expense belongs to one category.

Examples:

Uber

Dating

Entertainment

Health

Shopping

Emergency

Housing

Food

Transportation

Bills

Other

---

# 10. Functional Requirements

## FR-001

Register expenses.

---

## FR-002

Automatically classify expenses using AI.

---

## FR-003

Allow manual category correction.

---

## FR-004

Maintain monthly budgets.

---

## FR-005

Track remaining budget.

---

## FR-006

Answer financial questions.

Examples:

How much can I spend?

Can I buy this?

How much remains for Uber?

How much have I spent?

---

## FR-007

Simulate purchases.

Example:

"I want to buy a TV for R$3,000."

System calculates consequences before purchase.

---

## FR-008

Monthly summary.

---

## FR-009

Weekly summary.

---

## FR-010

Investment projection.

---

# 11. Agent Responsibilities

The AI Agent is responsible for:

Understanding natural language.

Identifying expense category.

Understanding user intent.

Requesting backend tools.

Explaining decisions.

Generating natural responses.

The AI Agent is NOT responsible for:

Calculations.

Business rules.

Database logic.

Budget updates.

Financial persistence.

---

# 12. Backend Responsibilities

The backend owns:

Calculations.

Database.

Transactions.

Budgets.

Goals.

Monthly resets.

Statistics.

Simulation engine.

Business rules.

---

# 13. User Experience

The conversation should feel like chatting with a financially responsible friend.

Never robotic.

Never command-based.

Never technical.

The assistant should proactively explain consequences.

Example:

Instead of:

"You have R$240."

Say:

"You still have R$240 available in your Dating budget.

Spending R$120 tonight will keep you comfortably within your monthly investment goal."

---

# 14. Success Metrics

Phase 1 is successful if:

The user no longer uses spreadsheets.

The user consults Ananke before purchases.

Monthly investment goal is consistently achieved.

Expense registration takes less than 10 seconds.

The system correctly classifies at least 90% of expenses.

---

# 15. MVP Scope

Included:

Expense registration.

AI categorization.

Monthly budgets.

WhatsApp interaction.

Purchase simulation.

Budget tracking.

Investment projection.

Monthly summaries.

Excluded:

Mobile application.

Automatic bank integrations.

Open Finance.

Multiple users.

Dashboards.

Analytics.

Notifications.

---

# 16. Product Personality

Ananke should be:

Calm.

Objective.

Encouraging.

Never judgmental.

Never sarcastic.

Never guilt-inducing.

It should guide.

Not criticize.

---

# 17. Core User Promise

Every interaction with Ananke should help the user make a better financial decision.

If a feature does not contribute to better decisions, it does not belong in the product.

---

# 18. Product Motto

**Spend with intention.**

Not with emotion.
