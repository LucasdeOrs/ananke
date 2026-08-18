import { randomUUID } from 'node:crypto';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { ContractErrorFilter } from '../src/common/contract-error.filter';
import { ResponseInterceptor } from '../src/common/response.interceptor';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';

// Basic integration coverage for Purchase Simulation (POST /simulations),
// running against the real dev Postgres. Uses the "Bills" category to avoid
// colliding with fixtures used by other e2e suites. Nothing this suite does
// should ever create rows outside of its own explicit setup — the endpoint
// itself must never persist anything.
describe('Simulations (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let categoryId: string;
  let budgetId: string;
  const userId = process.env.SINGLE_USER_ID ?? '00000000-0000-4000-8000-000000000001';
  const now = new Date();
  const currentMonth = now.getUTCMonth() + 1;
  const currentYear = now.getUTCFullYear();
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

    const category = await prisma.category.findFirstOrThrow({ where: { userId, name: 'Bills' } });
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
    await prisma.expense.deleteMany({ where: { userId, description: { startsWith: 'E2E Simulation ' } } });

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
        limitAmount: 40000,
      },
    });
    budgetId = budget.id;

    await prisma.expense.create({
      data: {
        id: randomUUID(),
        userId,
        categoryId,
        description: 'E2E Simulation bills expense',
        amount: 20000,
        occurredAt: new Date(Date.UTC(currentYear, currentMonth - 1, 5)),
        source: 'test',
      },
    });
  });

  afterAll(async () => {
    await prisma.budget.deleteMany({ where: { id: budgetId } });
    await prisma.expense.deleteMany({ where: { userId, description: { startsWith: 'E2E Simulation ' } } });
    await prisma.financialProfile.update({ where: { userId }, data: originalProfile });
    await app.close();
  });

  it('simulates a purchase that stays within the budget and preserves the goal', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/simulations')
      .send({ amount: 15000, description: 'New headphones', categoryId })
      .expect(201);

    expect(response.body.success).toBe(true);
    expect(response.body.data).toMatchObject({
      amount: 15000,
      affordable: true,
      before: { totalSpent: 20000, remainingBalance: 480000 },
      after: { totalSpent: 35000, remainingBalance: 465000 },
      projectedInvestment: 465000,
      projectedBudget: {
        categoryId,
        limitAmount: 40000,
        consumedBefore: 20000,
        consumedAfter: 35000,
        statusBefore: 'within_limit',
        statusAfter: 'within_limit',
        willExceed: false,
      },
      projectedGoals: {
        investmentTarget: 100000,
        goalPreserved: true,
        goalShortfall: 0,
      },
      financialImpact: {
        balanceChange: -15000,
        investmentChange: -15000,
      },
    });

    // consumedAfter/limitAmount = 35000/40000 = 87.5% -> above the 80% warning
    // threshold, even though the category isn't exceeded yet.
    expect(response.body.recommendations).toEqual([
      expect.objectContaining({ type: 'BUDGET_WARNING', categoryId }),
    ]);
  });

  it('flags willExceed when the purchase pushes the category over its budget', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/simulations')
      .send({ amount: 25000, categoryId })
      .expect(201);

    expect(response.body.data.projectedBudget).toMatchObject({
      consumedBefore: 20000,
      consumedAfter: 45000,
      statusBefore: 'within_limit',
      statusAfter: 'exceeded',
      willExceed: true,
    });
    expect(response.body.recommendations).toEqual([
      expect.objectContaining({ type: 'BUDGET_EXCEEDED', severity: 'critical', categoryId }),
    ]);
  });

  it('separates affordable from goalPreserved for a large purchase', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/simulations')
      .send({ amount: 420000 })
      .expect(201);

    // after.remainingBalance = 500000 - 20000 - 420000 = 60000 -> affordable
    // after.projectedInvestment = 60000 < investmentTarget 100000 -> goal not preserved
    expect(response.body.data.affordable).toBe(true);
    expect(response.body.data.projectedGoals.goalPreserved).toBe(false);
    expect(response.body.recommendations).toEqual([expect.objectContaining({ type: 'GOAL_AT_RISK' })]);
  });

  it('is not affordable for a purchase larger than the remaining balance', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/simulations')
      .send({ amount: 900000 })
      .expect(201);

    expect(response.body.data.affordable).toBe(false);
    // projectedInvestment floors at 0, still short of the investment target.
    expect(response.body.recommendations).toEqual([expect.objectContaining({ type: 'GOAL_AT_RISK' })]);
  });

  it('returns a null projectedBudget when no category is given', async () => {
    const response = await request(app.getHttpServer()).post('/api/v1/simulations').send({ amount: 10000 }).expect(201);

    expect(response.body.data.projectedBudget).toBeNull();
    // No budget/goal issues, confidence is high (income configured, a budget
    // exists for the period), and there's room to spend.
    expect(response.body.recommendations).toEqual([expect.objectContaining({ type: 'SAFE_TO_SPEND' })]);
  });

  it('returns CATEGORY_NOT_FOUND for a nonexistent category', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/simulations')
      .send({ amount: 10000, categoryId: '00000000-0000-4000-8000-999999999999' })
      .expect(404);

    expect(response.body.errors[0].code).toBe('CATEGORY_NOT_FOUND');
  });

  it('rejects a zero amount with a validation error', async () => {
    const response = await request(app.getHttpServer()).post('/api/v1/simulations').send({ amount: 0 }).expect(400);

    expect(response.body.errors[0].code).toBe('VALIDATION_ERROR');
  });

  it('never persists anything: expense and budget counts are unchanged after all simulations', async () => {
    const expenseCount = await prisma.expense.count({ where: { userId, description: { startsWith: 'E2E Simulation ' } } });
    const budgetCount = await prisma.budget.count({ where: { userId, categoryId, planningMonth: currentMonth, planningYear: currentYear } });

    expect(expenseCount).toBe(1); // only the one created in beforeAll
    expect(budgetCount).toBe(1); // only the one created in beforeAll
  });
});
