import { randomUUID } from 'node:crypto';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { ContractErrorFilter } from '../src/common/contract-error.filter';
import { ResponseInterceptor } from '../src/common/response.interceptor';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';

// Basic integration coverage for Expense Management, running against the
// real dev Postgres (see docker-compose.yml) with the user/categories from
// prisma/seed.ts already present.
describe('Expenses (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let categoryId: string;
  const userId = process.env.SINGLE_USER_ID ?? '00000000-0000-4000-8000-000000000001';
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
    const category = await prisma.category.findFirstOrThrow({ where: { userId, name: 'Transportation' } });
    categoryId = category.id;

    // Leftover from a previous failed run would collide with the unique
    // (user, category, month, year) constraint used by the budget test below.
    await prisma.budget.deleteMany({ where: { userId, categoryId, planningMonth: 8, planningYear: 2026 } });
  });

  afterAll(async () => {
    await prisma.expense.deleteMany({ where: { userId, description: { startsWith: 'E2E ' } } });
    await prisma.budget.deleteMany({ where: { id: { in: createdBudgetIds } } });
    await app.close();
  });

  it('registers an expense and returns the full ExpenseResult envelope', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/expenses')
      .send({
        description: 'E2E Uber ride',
        amount: 3200,
        categoryId,
        occurredAt: '2026-08-01T12:00:00Z',
      })
      .expect(201);

    expect(response.body.success).toBe(true);
    expect(response.body.data.expense.id).toEqual(expect.any(String));
    expect(response.body.data.expense.amount).toBe(3200);
    // No budget exists yet for Transportation in this period.
    expect(response.body.data.updatedBudget).toBeNull();
    expect(response.body.data.updatedProjection).toMatchObject({ period: { month: 8, year: 2026 } });
    expect(response.body.data.updatedProjection.totalSpent).toBeGreaterThanOrEqual(3200);
  });

  it('lists registered expenses', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/expenses')
      .send({ description: 'E2E Coffee', amount: 1500, categoryId, occurredAt: '2026-08-02T09:00:00Z' })
      .expect(201);

    const response = await request(app.getHttpServer()).get('/api/v1/expenses').expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.items.some((item: { description: string }) => item.description === 'E2E Coffee')).toBe(
      true,
    );
  });

  it('updates an expense and then soft-deletes it', async () => {
    const create = await request(app.getHttpServer())
      .post('/api/v1/expenses')
      .send({ description: 'E2E Taxi', amount: 2000, categoryId, occurredAt: '2026-08-03T09:00:00Z' })
      .expect(201);
    const expenseId = create.body.data.expense.id;

    const updated = await request(app.getHttpServer())
      .put(`/api/v1/expenses/${expenseId}`)
      .send({ amount: 2500 })
      .expect(200);
    expect(updated.body.data.expense.amount).toBe(2500);
    expect(updated.body.data.updatedProjection).toMatchObject({ period: { month: 8, year: 2026 } });

    await request(app.getHttpServer()).delete(`/api/v1/expenses/${expenseId}`).expect(200);

    const list = await request(app.getHttpServer()).get('/api/v1/expenses').expect(200);
    expect(list.body.data.items.some((item: { id: string }) => item.id === expenseId)).toBe(false);
  });

  it('reflects the expense in updatedBudget once a budget exists for its category/period', async () => {
    const budget = await prisma.budget.create({
      data: { id: randomUUID(), userId, categoryId, planningMonth: 8, planningYear: 2026, limitAmount: 50000 },
    });
    createdBudgetIds.push(budget.id);

    // Consumption is the sum of ALL active Transportation/August expenses
    // registered so far in this suite (Uber 3200 + Coffee 1500, Taxi doesn't
    // count since it was soft-deleted), not just this one — proving
    // updatedBudget reflects real aggregated consumption.
    const response = await request(app.getHttpServer())
      .post('/api/v1/expenses')
      .send({ description: 'E2E Bus pass', amount: 4000, categoryId, occurredAt: '2026-08-04T09:00:00Z' })
      .expect(201);

    expect(response.body.data.updatedBudget).toMatchObject({
      categoryId,
      limitAmount: 50000,
      consumedAmount: 3200 + 1500 + 4000,
      remainingAmount: 50000 - (3200 + 1500 + 4000),
      status: 'within_limit',
    });
  });

  it('recalculates the budget/projection for the expense\'s own occurredAt period, not the current month', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/expenses')
      .send({ description: 'E2E Backdated fare', amount: 900, categoryId, occurredAt: '2026-02-15T09:00:00Z' })
      .expect(201);

    // Uses February — a month with no budget configured — not August (which
    // has one from the previous test), proving the period is derived from
    // occurredAt rather than defaulted to "today".
    expect(response.body.data.updatedProjection.period).toEqual({ month: 2, year: 2026 });
    expect(response.body.data.updatedBudget).toBeNull();
  });

  it('rejects an invalid payload with a validation error envelope', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/expenses')
      .send({ amount: 3200, categoryId, occurredAt: '2026-08-01T12:00:00Z' }) // missing description
      .expect(400);

    expect(response.body.success).toBe(false);
    expect(response.body.errors[0].code).toBe('VALIDATION_ERROR');
  });

  it('returns CATEGORY_NOT_FOUND for a nonexistent category', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/expenses')
      .send({
        description: 'E2E Unknown category',
        amount: 1000,
        categoryId: '00000000-0000-4000-8000-999999999999',
        occurredAt: '2026-08-01T12:00:00Z',
      })
      .expect(404);

    expect(response.body.errors[0].code).toBe('CATEGORY_NOT_FOUND');
  });
});
