import { randomUUID } from 'node:crypto';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { ContractErrorFilter } from '../src/common/contract-error.filter';
import { ResponseInterceptor } from '../src/common/response.interceptor';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';

// Integration coverage for Recurring Expenses (Phase 3.4 — Phase 2 of
// docs/Product-roadmap.md), running against the real dev Postgres. Templates
// are lazily materialized into real Expense rows the first time a period
// that has an eligible occurrence is queried — these tests exercise that
// flow end-to-end, not just the template CRUD. Ownership (a template
// belonging to a different user) is covered by
// recurring-expense.service.spec.ts's in-memory fake — the single-user
// model stamps every e2e request with the same seeded user, so that
// scenario can't be produced end-to-end here (same convention as
// goals.e2e-spec.ts).
describe('Recurring Expenses (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let categoryId: string;
  const userId = process.env.SINGLE_USER_ID ?? '00000000-0000-4000-8000-000000000001';

  const createdRecurringExpenseIds: string[] = [];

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
  });

  afterAll(async () => {
    await prisma.expense.deleteMany({ where: { userId, description: { startsWith: 'E2E Recurring' } } });
    await prisma.recurringExpense.deleteMany({ where: { id: { in: createdRecurringExpenseIds } } });
    await app.close();
  });

  describe('POST /recurring-expenses', () => {
    it('creates a recurring expense template', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/recurring-expenses')
        .send({
          categoryId,
          description: 'E2E Recurring Netflix',
          amount: 4990,
          frequency: 'monthly',
          startDate: '2026-01-10T00:00:00Z',
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toMatchObject({
        id: expect.any(String),
        categoryId,
        description: 'E2E Recurring Netflix',
        amount: 4990,
        frequency: 'monthly',
      });
      createdRecurringExpenseIds.push(response.body.data.id);
    });

    it('rejects an unsupported frequency', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/recurring-expenses')
        .send({
          categoryId,
          description: 'E2E Recurring Weekly',
          amount: 1000,
          frequency: 'weekly',
          startDate: '2026-01-10T00:00:00Z',
        })
        .expect(400);

      expect(response.body.errors[0].code).toBe('VALIDATION_ERROR');
    });

    it('returns CATEGORY_NOT_FOUND for a nonexistent category', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/recurring-expenses')
        .send({
          categoryId: '00000000-0000-4000-8000-999999999999',
          description: 'E2E Recurring Unknown category',
          amount: 1000,
          frequency: 'monthly',
          startDate: '2026-01-10T00:00:00Z',
        })
        .expect(404);

      expect(response.body.errors[0].code).toBe('CATEGORY_NOT_FOUND');
    });
  });

  describe('GET /recurring-expenses', () => {
    it('lists created templates', async () => {
      const response = await request(app.getHttpServer()).get('/api/v1/recurring-expenses').expect(200);

      const ids = response.body.data.recurringExpenses.map((r: { id: string }) => r.id);
      expect(ids).toEqual(expect.arrayContaining(createdRecurringExpenseIds));
    });
  });

  describe('lazy materialization', () => {
    it('materializes an occurrence the first time its period is queried, and does not duplicate it on a second query', async () => {
      const created = await request(app.getHttpServer())
        .post('/api/v1/recurring-expenses')
        .send({
          categoryId,
          description: 'E2E Recurring Gym',
          amount: 8000,
          frequency: 'monthly',
          startDate: '2026-01-05T00:00:00Z',
        })
        .expect(201);
      createdRecurringExpenseIds.push(created.body.data.id);

      // June 2026 is fully in the past relative to the environment's current
      // date (2026-08-18), so the occurrence is unconditionally eligible —
      // no dependency on the exact day the suite happens to run.
      const first = await request(app.getHttpServer())
        .get('/api/v1/expenses')
        .query({ month: 6, year: 2026 })
        .expect(200);
      const matches = (items: Array<{ description: string }>) =>
        items.filter((item) => item.description === 'E2E Recurring Gym');
      expect(matches(first.body.data.items)).toHaveLength(1);

      const second = await request(app.getHttpServer())
        .get('/api/v1/expenses')
        .query({ month: 6, year: 2026 })
        .expect(200);
      expect(matches(second.body.data.items)).toHaveLength(1);

      // Materialized as a real, persisted Expense row tagged for
      // traceability — confirmed directly against the database since the
      // API view deliberately does not expose recurringExpenseId/source
      // (materialized expenses must be indistinguishable through the API).
      const row = await prisma.expense.findFirst({
        where: { userId, recurringExpenseId: created.body.data.id },
      });
      expect(row).toMatchObject({
        source: 'recurring',
        amount: 8000,
        categoryId,
      });
      expect(row!.occurrenceDate).toEqual(new Date(Date.UTC(2026, 5, 5)));
    });

    it('makes a materialized occurrence visible to Budget consumption for its period', async () => {
      const created = await request(app.getHttpServer())
        .post('/api/v1/recurring-expenses')
        .send({
          categoryId,
          description: 'E2E Recurring Insurance',
          amount: 12000,
          frequency: 'monthly',
          startDate: '2026-01-20T00:00:00Z',
        })
        .expect(201);
      createdRecurringExpenseIds.push(created.body.data.id);

      const budget = await prisma.budget.create({
        data: {
          id: randomUUID(),
          userId,
          categoryId,
          planningMonth: 3,
          planningYear: 2026,
          limitAmount: 100000,
        },
      });

      // Budget consumption is read directly, with no prior GET /expenses for
      // March 2026 — proving BudgetService itself triggers materialization
      // rather than depending on ExpenseService having been called first.
      const response = await request(app.getHttpServer())
        .get('/api/v1/budgets')
        .query({ month: 3, year: 2026 })
        .expect(200);

      const budgetView = response.body.data.budgets.find((b: { id: string }) => b.id === budget.id);
      expect(budgetView.consumedAmount).toBeGreaterThanOrEqual(12000);

      await prisma.budget.delete({ where: { id: budget.id } });
    });
  });

  describe('deleting a materialized occurrence', () => {
    it('does not reappear when the same period is queried again', async () => {
      const created = await request(app.getHttpServer())
        .post('/api/v1/recurring-expenses')
        .send({
          categoryId,
          description: 'E2E Recurring Storage',
          amount: 2500,
          frequency: 'monthly',
          startDate: '2026-02-01T00:00:00Z',
        })
        .expect(201);
      createdRecurringExpenseIds.push(created.body.data.id);

      const listed = await request(app.getHttpServer())
        .get('/api/v1/expenses')
        .query({ month: 5, year: 2026 })
        .expect(200);
      const occurrence = listed.body.data.items.find(
        (item: { description: string }) => item.description === 'E2E Recurring Storage',
      );
      expect(occurrence).toBeDefined();

      await request(app.getHttpServer()).delete(`/api/v1/expenses/${occurrence.id}`).expect(200);

      const relisted = await request(app.getHttpServer())
        .get('/api/v1/expenses')
        .query({ month: 5, year: 2026 })
        .expect(200);
      expect(
        relisted.body.data.items.some((item: { id: string }) => item.id === occurrence.id),
      ).toBe(false);

      // Deleted, not resurrected — the underlying row still exists (soft
      // delete) so re-materialization never runs for that occurrenceDate.
      const row = await prisma.expense.findFirst({ where: { id: occurrence.id } });
      expect(row?.deletedAt).not.toBeNull();
    });
  });

  describe('PUT /recurring-expenses/:id', () => {
    it('updates the mutable fields and ignores frequency/startDate', async () => {
      const created = await request(app.getHttpServer())
        .post('/api/v1/recurring-expenses')
        .send({
          categoryId,
          description: 'E2E Recurring Editable',
          amount: 3000,
          frequency: 'monthly',
          startDate: '2026-01-01T00:00:00Z',
        })
        .expect(201);
      createdRecurringExpenseIds.push(created.body.data.id);

      const response = await request(app.getHttpServer())
        .put(`/api/v1/recurring-expenses/${created.body.data.id}`)
        .send({ description: 'E2E Recurring Editable Updated', amount: 3500, frequency: 'weekly' })
        .expect(200);

      expect(response.body.data.description).toBe('E2E Recurring Editable Updated');
      expect(response.body.data.amount).toBe(3500);
      expect(response.body.data.frequency).toBe('monthly'); // ignored — whitelisted DTO
    });

    it('returns RECURRING_EXPENSE_NOT_FOUND for a non-existent id', async () => {
      const response = await request(app.getHttpServer())
        .put(`/api/v1/recurring-expenses/${randomUUID()}`)
        .send({ description: 'x' })
        .expect(404);

      expect(response.body.errors[0].code).toBe('RECURRING_EXPENSE_NOT_FOUND');
    });
  });

  describe('DELETE /recurring-expenses/:id', () => {
    it('physically deletes the template but preserves materialized history (200, data: null)', async () => {
      const created = await request(app.getHttpServer())
        .post('/api/v1/recurring-expenses')
        .send({
          categoryId,
          description: 'E2E Recurring ToDelete',
          amount: 1500,
          frequency: 'monthly',
          startDate: '2026-01-12T00:00:00Z',
        })
        .expect(201);

      // Materialize one occurrence before deleting the template.
      await request(app.getHttpServer()).get('/api/v1/expenses').query({ month: 4, year: 2026 }).expect(200);
      const materialized = await prisma.expense.findFirst({
        where: { userId, recurringExpenseId: created.body.data.id },
      });
      expect(materialized).not.toBeNull();

      const response = await request(app.getHttpServer())
        .delete(`/api/v1/recurring-expenses/${created.body.data.id}`)
        .expect(200);
      expect(response.body).toEqual({ success: true, data: null, recommendations: [], warnings: [] });

      const listed = await request(app.getHttpServer()).get('/api/v1/recurring-expenses').expect(200);
      expect(listed.body.data.recurringExpenses.map((r: { id: string }) => r.id)).not.toContain(
        created.body.data.id,
      );

      // The materialized Expense survives the template deletion — the FK
      // is nulled out (onDelete: SetNull), not cascaded.
      const survivingExpense = await prisma.expense.findFirst({ where: { id: materialized!.id } });
      expect(survivingExpense).not.toBeNull();
      expect(survivingExpense!.deletedAt).toBeNull();
      expect(survivingExpense!.recurringExpenseId).toBeNull();
    });

    it('returns RECURRING_EXPENSE_NOT_FOUND for a non-existent id', async () => {
      const response = await request(app.getHttpServer())
        .delete(`/api/v1/recurring-expenses/${randomUUID()}`)
        .expect(404);

      expect(response.body.errors[0].code).toBe('RECURRING_EXPENSE_NOT_FOUND');
    });
  });
});
