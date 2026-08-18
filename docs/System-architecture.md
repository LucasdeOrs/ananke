# ANANKE

# System Architecture

**Version:** 1.0

**Status:** Draft

---

# Purpose

This document defines the architectural principles, system boundaries, responsibilities and internal communication flow of Ananke.

The purpose of this architecture is to ensure that every component has a single responsibility while keeping the AI completely independent from business logic.

Ananke is designed as an **AI-Native Application**, not as a traditional application with AI features.

Artificial Intelligence is the interface.

The Financial Core is the product.

---

# Architecture Philosophy

The architecture is built around five fundamental principles.

## 1. AI is Replaceable

The system must never depend on a specific model.

Claude, GPT, Gemini or any future model should be interchangeable by replacing only the AI Provider implementation.

No business rule may exist inside prompts.

---

## 2. Business Logic is Deterministic

Financial calculations are never probabilistic.

Every identical input must always produce the exact same output.

Business rules belong exclusively to the Financial Core.

---

## 3. AI Reasons, The System Executes

Artificial Intelligence understands language.

The backend understands money.

The AI never executes business rules.

The backend never interprets natural language.

---

## 4. Every Responsibility Has One Owner

Each responsibility must belong to exactly one layer.

Conversation belongs to the Conversation Layer.

Reasoning belongs to the AI Layer.

Financial logic belongs to the Financial Core.

Persistence belongs to the Repository Layer.

Recommendations belong to the Recommendation Engine.

---

## 5. Future-Proof Design

The architecture must support future capabilities without redesigning the system.

Examples:

Open Finance

Bank Synchronization

Voice Conversations

Mobile Applications

Multiple Users

Recurring Expenses

Investment Tracking

---

# High-Level Architecture

```text
                            User

                              │

                              ▼

               WhatsApp / Web Dashboard

                              │

                              ▼

                  Communication Gateway

                              │

                              ▼

                 Conversation Service

                              │

                              ▼

                    AI Provider Layer

                Claude / GPT / Gemini

                              │

                              ▼

               Capability Orchestrator

                              │

        ┌────────────┬─────────────┬────────────┐

        ▼            ▼             ▼

Expense Mgmt   Budget Analysis   Purchase Advisor

        │            │             │

        └────────────┴─────────────┘

                     Financial Core

      Budgets
      Goals
      Expenses
      Calculations
      Policies
      Projections

                              │

                              ▼

              Recommendation Engine

      Suggestions
      Warnings
      Insights
      Spending Forecast
      Goal Impact

                              │

                              ▼

                 Repository Layer

                              │

                              ▼

                    PostgreSQL Database
```

---

# Layer Responsibilities

## 1. Communication Layer

Responsible for receiving and sending messages.

Possible implementations:

* WhatsApp
* Web Application
* Mobile Application
* Telegram
* Discord

Responsibilities:

Receive messages.

Deliver responses.

Authenticate requests.

Nothing else.

No business logic.

No AI.

No calculations.

---

## 2. Conversation Service

Acts as the conversation coordinator.

Responsibilities:

Maintain conversation state.

Load conversation history.

Build AI context.

Call AI Provider.

Receive AI decisions.

Execute requested capabilities.

Return the final response.

The Conversation Service never calculates budgets.

---

## 3. AI Provider Layer

Responsible for interacting with Large Language Models.

Initially:

Claude Sonnet

Future:

OpenAI

Gemini

Local Models

Responsibilities:

Understand intent.

Understand context.

Generate natural language.

Select capabilities.

Interpret user messages.

Never:

Access database.

Execute SQL.

Perform financial calculations.

Persist data.

---

## 4. Capability Orchestrator

This is the bridge between AI and business logic.

The AI never knows backend services.

The AI only knows Capabilities.

Examples:

Expense Management

Budget Analysis

Purchase Simulation

Configuration

Insights

The orchestrator translates those capabilities into backend operations.

This creates complete decoupling between AI and implementation.

---

# Why Capabilities Instead of Tools?

Traditional AI systems expose dozens of individual tools.

Example:

registerExpense()

deleteExpense()

getBudget()

updateExpense()

simulatePurchase()

...

As systems grow, prompts become increasingly complex.

Instead, Ananke exposes only business capabilities.

Example:

Expense Management

Internally this capability may execute:

registerExpense()

refreshBudget()

refreshProjection()

generateRecommendations()

The AI never needs to know.

---

# Financial Core

The Financial Core is the heart of Ananke.

Every financial decision originates here.

Responsibilities:

Budget calculations

Goal tracking

Category management

Monthly resets

Expense validation

Projection calculation

Simulation engine

Policy enforcement

Recurring expenses

Future Open Finance synchronization

The Financial Core contains zero AI.

---

# Recommendation Engine

This is the main differentiator of Ananke.

Traditional finance applications report numbers.

Ananke generates recommendations.

The Recommendation Engine transforms financial state into actionable insights.

Examples:

"You still have approximately five Uber rides available this month."

"If you make this purchase today, your projected investment will decrease by R$420."

"Your spending pace indicates you'll finish the month under budget."

The Recommendation Engine never communicates directly with users.

It produces structured recommendations.

The AI translates them into natural conversation.

---

# Repository Layer

Responsible only for persistence.

Responsibilities:

Read data.

Write data.

Transactions.

Indexes.

Caching.

Backups.

Repositories never contain business rules.

---

# Database

The database is the single source of truth.

All financial information originates here.

No prompt may become a source of financial state.

The AI always retrieves current information through the backend.

---

# Request Lifecycle

Example:

User:

"I spent R$42 on Uber."

Flow:

1. User sends message.

2. Conversation Service receives request.

3. AI Provider identifies intent.

4. AI selects:

Expense Management.

5. Capability Orchestrator executes the capability.

6. Financial Core validates data.

7. Expense is persisted.

8. Budget is recalculated.

9. Projection is recalculated.

10. Recommendation Engine generates insights.

11. AI receives structured data.

12. AI generates a conversational response.

13. User receives the answer.

---

# Structured Data Flow

Natural Language

↓

Intent Recognition

↓

Capability Selection

↓

Business Execution

↓

Recommendation Generation

↓

Natural Language Response

This pipeline must remain unchanged regardless of future features.

---

# Error Handling

Every layer handles only its own errors.

Communication Layer

Network errors.

Conversation Layer

Context errors.

AI Layer

Interpretation errors.

Capability Layer

Capability routing.

Financial Core

Business validation.

Repository

Persistence failures.

The AI must never invent missing information.

---

# Observability

Every request should be traceable.

Logs should include:

Conversation ID

User ID

Capability Executed

Execution Time

AI Provider

Model Used

Prompt Version

Response Time

Tool Execution Time

Business Execution Time

This enables debugging and continuous improvement.

---

# Extensibility

The architecture must support future modules without modifying existing layers.

Examples:

Open Finance

Investment Accounts

Multiple Users

Shared Budgets

Notifications

Voice Assistant

Calendar Integration

Expense Prediction

Smart Goals

Receipt OCR

Every new feature should become either:

* A new Capability
* A new Financial Core service
* A new Recommendation strategy

Never a change to the AI itself.

---

# Architectural Rules

The following rules are mandatory.

* AI never calculates.
* AI never persists data.
* AI never queries the database.
* Financial Core never interprets language.
* Recommendation Engine never communicates directly with users.
* Repository never contains business logic.
* Capabilities never perform calculations.
* Every financial value must originate from the Financial Core.
* Every recommendation must be generated from deterministic data.
* Every conversation must be explainable.

---

# Definition of Success

The architecture is considered successful when:

Changing the AI model requires no changes to business logic.

Adding a new capability does not require modifications to existing capabilities.

Financial calculations remain deterministic.

Every recommendation can be audited.

Every response can be traced back to its source.

Every layer has exactly one responsibility.

---

# Final Principle

Artificial Intelligence should make Ananke feel human.

The Financial Core should make Ananke correct.

Only when both work together does Ananke become trustworthy.
