import { randomUUID } from 'node:crypto';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { ContractErrorFilter } from '../src/common/contract-error.filter';
import { ResponseInterceptor } from '../src/common/response.interceptor';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';

// Integration coverage for Financial Insights (Phase 3.6 — Capability 5),
// running against the real dev Postgres. Uses the "Housing" category (no
// other e2e suite creates a Budget on it) and a fixed period (June 2026,
// well outside any test that relies on "the current month") for the
// monthly/categories fixtures — "current month" is reserved for the weekly
// test, which genuinely needs today's real date to fall in the ISO week
// under test.
describe('Insights (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let housingId: string;
  let otherId: string;
  const userId = process.env.SINGLE_USER_ID ?? '00000000-0000-4000-8000-000000000001';
  let originalProfile: { monthlyIncome: number; investmentGoal: number; currency: string; timezone: string };
  const createdBudgetIds: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.useGlobalInterceptors(new ResponseInterceptor());
    app.useGlobalFilters(new ContractErrorFilter());
    await app.init();

    prisma = app.get(PrismaService);

    const housing = await prisma.category.findFirstOrThrow({ where: { userId, name: 'Housing' } });
    housingId = housing.id;
    const other = await prisma.category.findFirstOrThrow({ where: { userId, name: 'Other' } });
    otherId = other.id;

    const profile = await prisma.financialProfile.findUniqueOrThrow({ where: { userId } });
    originalProfile = {
      monthlyIncome: profile.monthlyIncome,
      investmentGoal: profile.investmentGoal,
      currency: profile.currency,
      timezone: profile.timezone,
    };
    await prisma.financialProfile.update({ where: { userId }, data: { monthlyIncome: 500000, investmentGoal: 100000 } });

    await prisma.expense.deleteMany({ where: { userId, description: { startsWith: 'E2E Insights ' } } });
    await prisma.budget.deleteMany({ where: { userId, categoryId: housingId, planningMonth: 6, planningYear: 2026 } });

    const budget = await prisma.budget.create({
      data: { id: randomUUID(), userId, categoryId: housingId, planningMonth: 6, planningYear: 2026, limitAmount: 40000 },
    });
    createdBudgetIds.push(budget.id);

    // June 2026: 30000 Housing (75% of its budget) + 20000 Other (unbudgeted)
    // = 50000 total. May 2026 (previous period): 20000 Housing only.
    await prisma.expense.createMany({
      data: [
        {
          id: randomUUID(),
          userId,
          categoryId: housingId,
          description: 'E2E Insights June Housing',
          amount: 30000,
          occurredAt: new Date(Date.UTC(2026, 5, 5)),
          source: 'test',
        },
        {
          id: randomUUID(),
          userId,
          categoryId: otherId,
          description: 'E2E Insights June Other',
          amount: 20000,
          occurredAt: new Date(Date.UTC(2026, 5, 6)),
          source: 'test',
        },
        {
          id: randomUUID(),
          userId,
          categoryId: housingId,
          description: 'E2E Insights May Housing',
          amount: 20000,
          occurredAt: new Date(Date.UTC(2026, 4, 10)),
          source: 'test',
        },
      ],
    });
  });

  afterAll(async () => {
    await prisma.expense.deleteMany({ where: { userId, description: { startsWith: 'E2E Insights ' } } });
    await prisma.budget.deleteMany({ where: { id: { in: createdBudgetIds } } });
    await prisma.financialProfile.update({ where: { userId }, data: originalProfile });
    await app.close();
  });

  describe('GET /insights/monthly', () => {
    it('summarizes total spent, top categories, spending trend vs the previous month, and budget health', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/insights/monthly')
        .query({ month: 6, year: 2026 })
        .expect(200);

      expect(response.body.success).toBe(true);
      const { data } = response.body;
      expect(data.period).toEqual({ month: 6, year: 2026 });
      expect(data.totalSpent).toBe(50000);
      expect(data.topCategories[0]).toMatchObject({ categoryId: housingId, amount: 30000 });
      expect(data.spendingTrend).toMatchObject({ currentTotal: 50000, previousTotal: 20000, changeAmount: 30000 });
      expect(data.budgetHealth).toMatchObject({ totalBudgets: 1, withinLimitCount: 1, exceededCount: 0 });

      // Recommendations surface at the top level, same convention as every
      // other endpoint — no BUDGET_WARNING/EXCEEDED since 75% is below the
      // 80% threshold and the Housing budget isn't exceeded.
      expect(response.body.recommendations).toEqual([expect.objectContaining({ type: 'SAFE_TO_SPEND' })]);
    });

    it('surfaces BUDGET_EXCEEDED once consumption passes the limit', async () => {
      const budget = createdBudgetIds[0];
      await prisma.budget.update({ where: { id: budget }, data: { limitAmount: 10000 } });

      const response = await request(app.getHttpServer())
        .get('/api/v1/insights/monthly')
        .query({ month: 6, year: 2026 })
        .expect(200);

      expect(response.body.data.budgetHealth).toMatchObject({ exceededCount: 1, withinLimitCount: 0 });
      expect(response.body.recommendations).toEqual([
        expect.objectContaining({ type: 'BUDGET_EXCEEDED', categoryId: housingId }),
      ]);

      await prisma.budget.update({ where: { id: budget }, data: { limitAmount: 40000 } });
    });
  });

  describe('GET /insights/categories', () => {
    it('returns every category with spending, sorted highest first, not just budgeted ones', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/insights/categories')
        .query({ month: 6, year: 2026 })
        .expect(200);

      expect(response.body.data.period).toEqual({ month: 6, year: 2026 });
      const relevant = response.body.data.categories.filter((c: { categoryId: string }) =>
        [housingId, otherId].includes(c.categoryId),
      );
      expect(relevant).toEqual([
        { categoryId: housingId, amount: 30000, percentageOfTotal: 60 },
        { categoryId: otherId, amount: 20000, percentageOfTotal: 40 },
      ]);
    });
  });

  describe('GET /insights/weekly', () => {
    it('summarizes spending for the current ISO week', async () => {
      await prisma.expense.create({
        data: {
          id: randomUUID(),
          userId,
          categoryId: housingId,
          description: 'E2E Insights This Week',
          amount: 4200,
          occurredAt: new Date(),
          source: 'test',
        },
      });

      const response = await request(app.getHttpServer()).get('/api/v1/insights/weekly').expect(200);

      expect(response.body.data.totalSpent).toBeGreaterThanOrEqual(4200);
      expect(response.body.data.period.weekStart).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(response.body.data.period.weekEnd).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      // No budget/goal data at week granularity.
      expect(response.body.data.budgetHealth).toBeUndefined();
      expect(response.body.recommendations).toEqual([]);
    });
  });
});
