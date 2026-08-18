import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Technical prerequisite for Phase 1 (no auth yet): the single env-configured
// user, its mandatory 1:1 FinancialProfile, and the approved default
// categories. FinancialProfile has no "create" endpoint/capability by design
// (docs/API-specification.md only defines GET/PUT) — it is provisioned here,
// the same way the user itself is.
const DEFAULT_CATEGORIES = [
  'Transportation',
  'Dating',
  'Food',
  'Shopping',
  'Health',
  'Entertainment',
  'Housing',
  'Bills',
  'Other',
];

// Minimal, non-zero starting values so a freshly seeded environment already
// shows a meaningful projection/safe-to-spend (monthlyIncome=0 makes every
// projection read as "low confidence" and every simulation trivially
// "affordable", which isn't useful to look at while building the frontend).
// Deliberately not "excessive" — no fabricated expense history, only the
// account-level numbers a real user would configure via PUT /profile on day one.
const STARTER_MONTHLY_INCOME = 500000; // R$ 5,000.00
const STARTER_INVESTMENT_GOAL = 100000; // R$ 1,000.00/month

// A handful of example budgets for the current planning period, covering
// commonly used categories — enough for GET /budgets and GET
// /planning/projection to show real consumption/utilization data out of the
// box, without inventing expense history to back them.
const STARTER_BUDGETS: Array<{ category: string; limitAmount: number }> = [
  { category: 'Food', limitAmount: 80000 }, // R$ 800.00
  { category: 'Transportation', limitAmount: 40000 }, // R$ 400.00
  { category: 'Entertainment', limitAmount: 30000 }, // R$ 300.00
];

async function main(): Promise<void> {
  const userId = process.env.SINGLE_USER_ID;
  const userName = process.env.SINGLE_USER_NAME ?? 'User';

  if (!userId) {
    throw new Error('SINGLE_USER_ID must be set to seed the database.');
  }

  await prisma.user.upsert({
    where: { id: userId },
    update: {},
    create: { id: userId, name: userName },
  });

  await prisma.financialProfile.upsert({
    where: { userId },
    update: {},
    create: {
      userId,
      monthlyIncome: STARTER_MONTHLY_INCOME,
      investmentGoal: STARTER_INVESTMENT_GOAL,
      currency: 'BRL',
      timezone: 'America/Sao_Paulo',
    },
  });

  const categoryIdByName = new Map<string, string>();
  for (const name of DEFAULT_CATEGORIES) {
    const category = await prisma.category.upsert({
      where: { userId_name: { userId, name } },
      update: {},
      create: { userId, name, isDefault: true },
    });
    categoryIdByName.set(name, category.id);
  }

  // Always the current period, so re-seeding (or seeding a fresh environment
  // months from now) still produces budgets for "this month" — not a period
  // that was hardcoded once and silently goes stale.
  const now = new Date();
  const planningMonth = now.getUTCMonth() + 1;
  const planningYear = now.getUTCFullYear();

  for (const { category, limitAmount } of STARTER_BUDGETS) {
    const categoryId = categoryIdByName.get(category);
    if (!categoryId) {
      continue;
    }
    await prisma.budget.upsert({
      where: {
        userId_categoryId_planningMonth_planningYear: { userId, categoryId, planningMonth, planningYear },
      },
      update: {},
      create: { userId, categoryId, planningMonth, planningYear, limitAmount },
    });
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error: unknown) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
