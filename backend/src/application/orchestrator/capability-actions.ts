// The closed whitelist of actions the AI may invoke — one entry per method
// on an approved capability (Expense Management, Budget Management,
// Purchase Simulation, Financial Planning, User Configuration, and — as of
// Phase 3.5 — Category Management, Goal Management, and Recurring Expense
// Management). The AI can only ever pick a `name` from this list; there is
// no way to reach a repository, a service, or any capability not listed
// here.
//
// Every capability built from here on must be added to this whitelist as
// part of its own implementation phase, not as a later retrofit — Category,
// Goal, and Recurring Expense management shipped with full CRUD + a UI
// across three separate phases before any of them reached the AI, which is
// the gap Phase 3.5 exists to close. See CLAUDE.md's Implementation
// Workflow.
export interface CapabilityActionDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

const MONEY_DESCRIPTION = 'Integer amount in the smallest currency unit (e.g. cents) — always a positive integer.';

export const CAPABILITY_ACTIONS: CapabilityActionDefinition[] = [
  {
    name: 'register_expense',
    description:
      'Register a new expense the user made. Requires the exact categoryId from the categories listed in context — never invent one.',
    inputSchema: {
      type: 'object',
      properties: {
        description: { type: 'string', description: 'Short description of the purchase.' },
        amount: { type: 'integer', description: MONEY_DESCRIPTION },
        categoryId: { type: 'string', description: 'The category UUID from context that best matches this expense.' },
        merchant: { type: 'string', description: 'Merchant or vendor name, if known.' },
        paymentMethod: { type: 'string', description: 'How the user paid, if mentioned.' },
        occurredAt: {
          type: 'string',
          description: "ISO-8601 date/time the expense happened. Use today's date from context if the user does not say otherwise.",
        },
        notes: { type: 'string', description: 'Any additional context worth keeping.' },
      },
      required: ['description', 'amount', 'categoryId', 'occurredAt'],
    },
  },
  {
    name: 'update_expense',
    description: 'Update fields of an existing expense. Only include the fields that are changing.',
    inputSchema: {
      type: 'object',
      properties: {
        expenseId: { type: 'string', description: 'UUID of the expense to update.' },
        description: { type: 'string' },
        amount: { type: 'integer', description: MONEY_DESCRIPTION },
        categoryId: { type: 'string' },
        merchant: { type: 'string' },
        paymentMethod: { type: 'string' },
        occurredAt: { type: 'string', description: 'ISO-8601 date/time.' },
        notes: { type: 'string' },
      },
      required: ['expenseId'],
    },
  },
  {
    name: 'delete_expense',
    description: 'Delete (soft-delete) an existing expense. Deletion should be exceptional — confirm intent before calling this.',
    inputSchema: {
      type: 'object',
      properties: {
        expenseId: { type: 'string', description: 'UUID of the expense to delete.' },
      },
      required: ['expenseId'],
    },
  },
  {
    name: 'list_expenses',
    description: 'List the user\'s registered expenses, optionally filtered by month, year, or category.',
    inputSchema: {
      type: 'object',
      properties: {
        month: { type: 'integer', description: '1-12. Defaults to the current month if omitted together with year.' },
        year: { type: 'integer' },
        categoryId: { type: 'string' },
        limit: { type: 'integer' },
        offset: { type: 'integer' },
      },
    },
  },
  {
    name: 'create_budget',
    description: 'Create a new monthly budget limit for a category. Fails if one already exists for that category and period.',
    inputSchema: {
      type: 'object',
      properties: {
        categoryId: { type: 'string' },
        limitAmount: { type: 'integer', description: MONEY_DESCRIPTION },
        planningMonth: { type: 'integer', description: '1-12. Defaults to the current month.' },
        planningYear: { type: 'integer', description: 'Defaults to the current year.' },
      },
      required: ['categoryId', 'limitAmount'],
    },
  },
  {
    name: 'update_budget',
    description: "Change the limit of an existing budget. Requires the budget's id — use list_budgets first if you don't already have it.",
    inputSchema: {
      type: 'object',
      properties: {
        budgetId: { type: 'string' },
        limitAmount: { type: 'integer', description: MONEY_DESCRIPTION },
      },
      required: ['budgetId', 'limitAmount'],
    },
  },
  {
    name: 'list_budgets',
    description: 'List the user\'s budgets for a period, with current consumption calculated from active expenses.',
    inputSchema: {
      type: 'object',
      properties: {
        month: { type: 'integer', description: 'Defaults to the current month.' },
        year: { type: 'integer', description: 'Defaults to the current year.' },
        categoryId: { type: 'string' },
      },
    },
  },
  {
    name: 'get_profile',
    description: "Get the user's financial profile: monthly income, monthly investment target, currency, and timezone.",
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'update_profile',
    description: "Update fields of the user's financial profile. Only include the fields that are changing.",
    inputSchema: {
      type: 'object',
      properties: {
        monthlyIncome: { type: 'integer', description: MONEY_DESCRIPTION },
        investmentGoal: { type: 'integer', description: 'The monthly investment target amount, same unit as monthlyIncome.' },
        currency: { type: 'string' },
        timezone: { type: 'string' },
      },
    },
  },
  {
    name: 'get_projection',
    description:
      'Get the current financial projection for a period: income, total spent, remaining balance, projected investment, and per-category budget status.',
    inputSchema: {
      type: 'object',
      properties: {
        month: { type: 'integer', description: 'Defaults to the current month.' },
        year: { type: 'integer', description: 'Defaults to the current year.' },
      },
    },
  },
  {
    name: 'get_safe_to_spend',
    description: 'Get how much the user can safely spend this period without compromising their investment goal.',
    inputSchema: {
      type: 'object',
      properties: {
        month: { type: 'integer', description: 'Defaults to the current month.' },
        year: { type: 'integer', description: 'Defaults to the current year.' },
      },
    },
  },
  {
    name: 'simulate_purchase',
    description:
      'Simulate the impact of a hypothetical purchase WITHOUT registering it. Use this whenever the user asks "can I afford X" or "what if I spend Y" before actually registering an expense.',
    inputSchema: {
      type: 'object',
      properties: {
        amount: { type: 'integer', description: MONEY_DESCRIPTION },
        description: { type: 'string', description: 'What the hypothetical purchase is.' },
        categoryId: { type: 'string', description: 'Category the purchase would belong to, if it can be inferred.' },
      },
      required: ['amount'],
    },
  },
  {
    name: 'list_categories',
    description: "List the user's expense categories, with their ids.",
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'create_category',
    description: 'Create a new expense category.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Category name, max 50 characters.' },
      },
      required: ['name'],
    },
  },
  {
    name: 'update_category',
    description: "Rename an existing category. Requires the category's id — use list_categories first if you don't already have it.",
    inputSchema: {
      type: 'object',
      properties: {
        categoryId: { type: 'string' },
        name: { type: 'string', description: 'New name, max 50 characters.' },
      },
      required: ['categoryId'],
    },
  },
  {
    name: 'delete_category',
    description:
      'Permanently delete a category. Fails if it is one of the default categories, or if any active expense or budget still references it — confirm intent before calling this.',
    inputSchema: {
      type: 'object',
      properties: {
        categoryId: { type: 'string' },
      },
      required: ['categoryId'],
    },
  },
  {
    name: 'list_goals',
    description: "List the user's financial goals for a planning period.",
    inputSchema: {
      type: 'object',
      properties: {
        month: { type: 'integer', description: '1-12. Defaults to the current month.' },
        year: { type: 'integer', description: 'Defaults to the current year.' },
      },
    },
  },
  {
    name: 'create_goal',
    description:
      'Create a new financial goal for a planning period (e.g. "invest R$2,000 this month", "reduce Uber spending"). type is a free-form label, not a fixed category.',
    inputSchema: {
      type: 'object',
      properties: {
        type: { type: 'string', description: 'Free-form label for the goal, max 50 characters.' },
        targetAmount: { type: 'integer', description: MONEY_DESCRIPTION },
        planningMonth: { type: 'integer', description: '1-12. Defaults to the current month.' },
        planningYear: { type: 'integer', description: 'Defaults to the current year.' },
      },
      required: ['type', 'targetAmount'],
    },
  },
  {
    name: 'update_goal',
    description:
      "Change the target amount of an existing goal. Requires the goal's id — use list_goals first if you don't already have it. The goal's type and period cannot be changed.",
    inputSchema: {
      type: 'object',
      properties: {
        goalId: { type: 'string' },
        targetAmount: { type: 'integer', description: MONEY_DESCRIPTION },
      },
      required: ['goalId', 'targetAmount'],
    },
  },
  {
    name: 'delete_goal',
    description: 'Permanently delete a goal. Confirm intent before calling this.',
    inputSchema: {
      type: 'object',
      properties: {
        goalId: { type: 'string' },
      },
      required: ['goalId'],
    },
  },
  {
    name: 'list_recurring_expenses',
    description:
      "List the user's recurring expense templates (rent, subscriptions, bills). This lists the templates only, not the individual expenses they generate each month — use list_expenses for those.",
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'create_recurring_expense',
    description:
      'Create a new recurring expense template (e.g. "R$50 Netflix every month starting today"). Only monthly frequency is supported right now. This does not register an expense immediately — occurrences appear automatically in list_expenses once their period arrives.',
    inputSchema: {
      type: 'object',
      properties: {
        categoryId: { type: 'string', description: 'The category UUID from context that best matches this expense.' },
        description: { type: 'string', description: 'Short description, e.g. "Netflix".' },
        amount: { type: 'integer', description: MONEY_DESCRIPTION },
        frequency: { type: 'string', description: 'Must be exactly "monthly" — no other value is supported yet.' },
        startDate: { type: 'string', description: "ISO-8601 date the recurrence starts. Use today's date from context if the user does not say otherwise." },
        merchant: { type: 'string', description: 'Merchant or vendor name, if known.' },
        endDate: { type: 'string', description: 'ISO-8601 date the recurrence stops, if the user gives one.' },
      },
      required: ['categoryId', 'description', 'amount', 'frequency', 'startDate'],
    },
  },
  {
    name: 'update_recurring_expense',
    description:
      "Update fields of an existing recurring expense template. Only include the fields that are changing. The template's frequency and start date cannot be changed. Requires the template's id — use list_recurring_expenses first if you don't already have it.",
    inputSchema: {
      type: 'object',
      properties: {
        recurringExpenseId: { type: 'string' },
        categoryId: { type: 'string' },
        description: { type: 'string' },
        amount: { type: 'integer', description: MONEY_DESCRIPTION },
        merchant: { type: 'string' },
        endDate: { type: 'string', description: 'ISO-8601 date.' },
      },
      required: ['recurringExpenseId'],
    },
  },
  {
    name: 'delete_recurring_expense',
    description:
      'Permanently delete a recurring expense template. Past expenses it already generated are kept — this only stops future occurrences. Confirm intent before calling this.',
    inputSchema: {
      type: 'object',
      properties: {
        recurringExpenseId: { type: 'string' },
      },
      required: ['recurringExpenseId'],
    },
  },
  {
    name: 'get_monthly_insights',
    description:
      'Summarize a planning period: total spent, top spending categories, how spending changed vs the previous period, and budget health (how many budgets are within limit / approaching / exceeded). Use this for "summarize my month" or "how am I doing financially" style questions.',
    inputSchema: {
      type: 'object',
      properties: {
        month: { type: 'integer', description: '1-12. Defaults to the current month.' },
        year: { type: 'integer', description: 'Defaults to the current year.' },
      },
    },
  },
  {
    name: 'get_category_breakdown',
    description:
      'Get spending broken down by every category for a period, sorted highest first. Use this for "where am I spending the most" style questions.',
    inputSchema: {
      type: 'object',
      properties: {
        month: { type: 'integer', description: '1-12. Defaults to the current month.' },
        year: { type: 'integer', description: 'Defaults to the current year.' },
      },
    },
  },
  {
    name: 'get_weekly_insights',
    description:
      'Summarize spending for the current week (Monday-Sunday) vs the previous week. No budget or goal data — those are month-scoped. Use this only when the user specifically asks about this week, not for general summaries.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'suggest_category_for_merchant',
    description:
      "Check which category the user has used most often for a specific merchant/vendor in their own past expenses. Call this BEFORE register_expense whenever the user mentions a merchant name and the category isn't already obvious from context — use the result as one input to your classification, never as an automatic override, and still prioritize conversational context over it (e.g. a restaurant usually classified as Food should still become Dating if the user says it was a date). Returns null when there's no history for this merchant yet — that's normal for a new merchant, just classify by context as usual.",
    inputSchema: {
      type: 'object',
      properties: {
        merchant: { type: 'string', description: 'The merchant/vendor name exactly as understood from the conversation.' },
      },
      required: ['merchant'],
    },
  },
];
