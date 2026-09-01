import { randomUUID } from 'node:crypto';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { ContractErrorFilter } from '../src/common/contract-error.filter';
import { ResponseInterceptor } from '../src/common/response.interceptor';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';

// Basic integration coverage for Financial Planning (GET /planning/projection,
// GET /planning/safe-to-spend), running against the real dev Postgres. Uses
// the "Entertainment" category to avoid colliding with fixtures used by
// other e2e suites, and restores the profile afterwards.
describe('Planning (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let categoryId: string;
  const userId = process.env.SINGLE_USER_ID ?? '00000000-0000-4000-8000-000000000001';
  const now = new Date();
  const currentMonth = now.getUTCMonth() + 1;
  const currentYear = now.getUTCFullYear();
  let budgetId: string;
  let originalProfile: { monthlyIncome: number; investmentGoal: number; currency: string; timezone: string };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.useGlobalInterceptors(new ResponseInterceptor());
    app.useGlobalFilters(new ContractErrorFilter());
    await app.init();

    prisma = app.get(PrismaService);

    const category = await prisma.category.findFirstOrThrow({ where: { userId, name: 'Entertainment' } });
    categoryId = category.id;

    const profile = await prisma.financialProfile.findUniqueOrThrow({ where: { userId } });
    originalProfile = {
      monthlyIncome: profile.monthlyIncome,
      investmentGoal: profile.investmentGoal,
      currency: profile.currency,
      timezone: profile.timezone,
    };

    await prisma.budget.deleteMany({
      where: { userId, categoryId, planningMonth: currentMonth, planningYear: currentYear },
    });
    await prisma.expense.deleteMany({ where: { userId, description: { startsWith: 'E2E Planning ' } } });

    await prisma.financialProfile.update({
      where: { userId },
      data: { monthlyIncome: 500000, investmentGoal: 100000 },
    });

    const budget = await prisma.budget.create({
      data: {
        id: randomUUID(),
        userId,
        categoryId,
        planningMonth: currentMonth,
        planningYear: currentYear,
        limitAmount: 45000,
      },
    });
    budgetId = budget.id;

    // 30000 inside the budgeted category, 20000 outside any budget — total
    // spending must include both to prove sumActiveAmountForPeriod isn't
    // scoped to budgeted categories only.
    await prisma.expense.create({
      data: {
        id: randomUUID(),
        userId,
        categoryId,
        description: 'E2E Planning entertainment expense',
        amount: 30000,
        occurredAt: new Date(Date.UTC(currentYear, currentMonth - 1, 5)),
        source: 'test',
      },
    });
    const otherCategory = await prisma.category.findFirstOrThrow({ where: { userId, name: 'Other' } });
    await prisma.expense.create({
      data: {
        id: randomUUID(),
        userId,
        categoryId: otherCategory.id,
        description: 'E2E Planning unbudgeted expense',
        amount: 20000,
        occurredAt: new Date(Date.UTC(currentYear, currentMonth - 1, 6)),
        source: 'test',
      },
    });
  });

  afterAll(async () => {
    await prisma.budget.deleteMany({ where: { id: budgetId } });
    await prisma.expense.deleteMany({ where: { userId, description: { startsWith: 'E2E Planning ' } } });
    await prisma.financialProfile.update({ where: { userId }, data: originalProfile });
    await app.close();
  });

  it('computes the full projection including spending outside budgeted categories', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/planning/projection').expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data).toMatchObject({
      monthlyIncome: 500000,
      investmentTarget: 100000,
      totalSpent: 50000,
      remainingBalance: 450000,
      projectedInvestment: 450000,
    });
    expect(response.body.data.warnings).toBeUndefined();

    const category = response.body.data.categories.find((c: { categoryId: string }) => c.categoryId === categoryId);
    expect(category).toMatchObject({
      limitAmount: 45000,
      consumedAmount: 30000,
      remainingAmount: 15000,
      utilization: 66.67,
      status: 'within_limit',
    });

    // No budget/goal issues, confidence is high, and there's room to spend —
    // the Recommendation Engine's fallback applies.
    expect(response.body.recommendations).toEqual([expect.objectContaining({ type: 'SAFE_TO_SPEND' })]);
  });

  it('computes safe-to-spend reserving the investment target, with high confidence', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/planning/safe-to-spend').expect(200);

    expect(response.body.data).toMatchObject({
      safeSpendingLimit: 350000,
      projectedInvestment: 450000,
      projectedBalance: 450000,
      confidence: 'high',
    });
    expect(response.body.recommendations).toEqual([expect.objectContaining({ type: 'SAFE_TO_SPEND' })]);
  });

  it('surfaces a BUDGET_EXCEEDED recommendation once the category budget is exceeded', async () => {
    await prisma.budget.update({ where: { id: budgetId }, data: { limitAmount: 10000 } });

    const response = await request(app.getHttpServer()).get('/api/v1/planning/projection').expect(200);

    const category = response.body.data.categories.find((c: { categoryId: string }) => c.categoryId === categoryId);
    expect(category.status).toBe('exceeded');
    expect(response.body.recommendations).toEqual([
      expect.objectContaining({ type: 'BUDGET_EXCEEDED', severity: 'critical', categoryId }),
    ]);

    await prisma.budget.update({ where: { id: budgetId }, data: { limitAmount: 45000 } });
  });

  it('reports low confidence and no recommendations when monthlyIncome is not configured', async () => {
    await prisma.financialProfile.update({ where: { userId }, data: { monthlyIncome: 0, investmentGoal: 0 } });

    const response = await request(app.getHttpServer()).get('/api/v1/planning/safe-to-spend').expect(200);

    expect(response.body.data.confidence).toBe('low');
    expect(response.body.data.safeSpendingLimit).toBe(0);
    // Low confidence blocks SAFE_TO_SPEND even though nothing else is wrong.
    expect(response.body.recommendations).toEqual([]);
  });

  it('surfaces SPENDING_PACE_WARNING when on track today but trending to miss the goal by month-end', async () => {
    const daysInMonth = new Date(Date.UTC(currentYear, currentMonth, 0)).getUTCDate();
    const daysElapsed = now.getUTCDate();
    if (daysElapsed < 5 || daysElapsed >= daysInMonth) {
      // Too early in the month to evaluate pace, or the last day (extrapolated spend
      // can never diverge from today's actual spend then) — skip either edge.
      return;
    }

    await prisma.financialProfile.update({ where: { userId }, data: { monthlyIncome: 500000, investmentGoal: 100000 } });
    const otherCategory = await prisma.category.findFirstOrThrow({ where: { userId, name: 'Other' } });

    // beforeAll's fixture already spent 50000 total (30000 Entertainment + 20000
    // Other) — top up with an unbudgeted expense so totalSpent lands exactly on
    // "on track today" (projectedInvestment == investmentTarget), while the
    // extrapolated month-end pace overshoots it.
    const topUp = await prisma.expense.create({
      data: {
        id: randomUUID(),
        userId,
        categoryId: otherCategory.id,
        description: 'E2E Planning pace top-up',
        amount: 350000,
        occurredAt: new Date(Date.UTC(currentYear, currentMonth - 1, 7)),
        source: 'test',
      },
    });

    try {
      const response = await request(app.getHttpServer()).get('/api/v1/planning/projection').expect(200);

      expect(response.body.data.totalSpent).toBe(400000);
      expect(response.body.data.projectedInvestment).toBe(100000);
      expect(response.body.recommendations).toEqual([expect.objectContaining({ type: 'SPENDING_PACE_WARNING' })]);
    } finally {
      await prisma.expense.deleteMany({ where: { id: topUp.id } });
    }
  });
});
