// The closed whitelist of actions the AI may invoke — one entry per method
// on the five approved capabilities (docs: only Expense Management, Budget
// Management, Purchase Simulation, Financial Planning, and User
// Configuration). The AI can only ever pick a `name` from this list; there
// is no way to reach a repository, a service, or any capability not listed
// here.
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
];
