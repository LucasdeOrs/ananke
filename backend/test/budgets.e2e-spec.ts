import { randomUUID } from 'node:crypto';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { ContractErrorFilter } from '../src/common/contract-error.filter';
import { ResponseInterceptor } from '../src/common/response.interceptor';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';

// Basic integration coverage for Budget Management (GET, POST, PUT), running
// against the real dev Postgres with the user/categories from prisma/seed.ts
// already present. Uses the "Health" category so it doesn't collide with the
// "Transportation" fixtures used by expenses.e2e-spec.ts.
describe('Budgets (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let categoryId: string;
  const userId = process.env.SINGLE_USER_ID ?? '00000000-0000-4000-8000-000000000001';
  const now = new Date();
  const currentMonth = now.getUTCMonth() + 1;
  const currentYear = now.getUTCFullYear();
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
    const category = await prisma.category.findFirstOrThrow({ where: { userId, name: 'Health' } });
    categoryId = category.id;

    // Make sure a leftover budget from a previous failed run doesn't collide
    // with the unique (user, category, month, year) constraint.
    await prisma.budget.deleteMany({ where: { userId, categoryId, planningMonth: currentMonth, planningYear: currentYear } });
    await prisma.expense.deleteMany({ where: { userId, description: { startsWith: 'E2E Budget ' } } });
  });

  afterAll(async () => {
    await prisma.budget.deleteMany({ where: { id: { in: createdBudgetIds } } });
    await prisma.expense.deleteMany({ where: { userId, description: { startsWith: 'E2E Budget ' } } });
    await app.close();
  });

  it('creates a budget for the current planning period', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/budgets')
      .send({ categoryId, limitAmount: 45000 })
      .expect(201);

    expect(response.body.success).toBe(true);
    expect(response.body.data).toMatchObject({
      categoryId,
      limitAmount: 45000,
      consumedAmount: 0,
      remainingAmount: 45000,
      utilization: 0,
      status: 'within_limit',
    });

    createdBudgetIds.push(response.body.data.id);
  });

  it('rejects a duplicate budget for the same category and period', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/budgets')
      .send({ categoryId, limitAmount: 10000 })
      .expect(409);

    expect(response.body.errors[0].code).toBe('BUDGET_ALREADY_EXISTS');
  });

  it('rejects a zero limitAmount with a validation error', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/budgets')
      .send({ categoryId, limitAmount: 0 })
      .expect(400);

    expect(response.body.errors[0].code).toBe('VALIDATION_ERROR');
  });

  it('calculates consumption from active expenses on GET', async () => {
    await prisma.expense.create({
      data: {
        id: randomUUID(),
        userId,
        categoryId,
        description: 'E2E Budget expense',
        amount: 10000,
        occurredAt: new Date(Date.UTC(currentYear, currentMonth - 1, 10)),
        source: 'test',
      },
    });

    const response = await request(app.getHttpServer())
      .get('/api/v1/budgets')
      .query({ categoryId })
      .expect(200);

    const budget = response.body.data.budgets.find((b: { categoryId: string }) => b.categoryId === categoryId);
    expect(budget).toMatchObject({
      limitAmount: 45000,
      consumedAmount: 10000,
      remainingAmount: 35000,
      utilization: 22.22,
      status: 'within_limit',
    });
    expect(response.body.data.totalBudget).toBeGreaterThanOrEqual(45000);
    // 22.22% is below the 80% warning threshold — no recommendation yet.
    expect(response.body.recommendations).toEqual([]);
  });

  it('flips to exceeded once the limit is lowered below current consumption', async () => {
    const budgetId = createdBudgetIds[0];

    const response = await request(app.getHttpServer())
      .put(`/api/v1/budgets/${budgetId}`)
      .send({ limitAmount: 5000 })
      .expect(200);

    expect(response.body.data).toMatchObject({
      limitAmount: 5000,
      consumedAmount: 10000,
      remainingAmount: -5000,
      utilization: 200,
      status: 'exceeded',
    });
    // PUT is not wired to the Recommendation Engine in this iteration —
    // recommendations stay at the default empty array for this endpoint.
    expect(response.body.recommendations).toEqual([]);
  });

  it('surfaces a BUDGET_EXCEEDED recommendation on GET once the category is over its limit', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/budgets')
      .query({ categoryId })
      .expect(200);

    expect(response.body.recommendations).toEqual([
      expect.objectContaining({ type: 'BUDGET_EXCEEDED', severity: 'critical', categoryId }),
    ]);
  });

  it('returns BUDGET_NOT_FOUND when updating a nonexistent budget', async () => {
    const response = await request(app.getHttpServer())
      .put('/api/v1/budgets/00000000-0000-4000-8000-999999999999')
      .send({ limitAmount: 1000 })
      .expect(404);

    expect(response.body.errors[0].code).toBe('BUDGET_NOT_FOUND');
  });
});
