import { randomUUID } from 'node:crypto';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { ContractErrorFilter } from '../src/common/contract-error.filter';
import { ResponseInterceptor } from '../src/common/response.interceptor';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';

// Integration coverage for the Categories API, running against the real dev
// Postgres with the user/categories from prisma/seed.ts already present.
// Every fixture this suite creates is prefixed "E2E " and cleaned up in
// afterAll, except the "Dating" default category (unused by name in every
// other e2e suite — verified by grep before choosing it), which is renamed
// temporarily and restored.
// Category names are capped at 50 chars (schema + DTO) — random suffixes
// below use a short 8-char slice of a UUID, not the full 36-char UUID, to
// stay comfortably under that limit even with a descriptive prefix.
function uniqueName(prefix: string): string {
  return `${prefix} ${randomUUID().slice(0, 8)}`;
}

describe('Categories (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const userId = process.env.SINGLE_USER_ID ?? '00000000-0000-4000-8000-000000000001';
  const now = new Date();
  const currentMonth = now.getUTCMonth() + 1;
  const currentYear = now.getUTCFullYear();

  const createdCategoryIds: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.useGlobalInterceptors(new ResponseInterceptor());
    app.useGlobalFilters(new ContractErrorFilter());
    await app.init();

    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.categoryCorrection.deleteMany({ where: { userId, merchant: { startsWith: 'E2E Categories ' } } });
    await prisma.expense.deleteMany({ where: { userId, description: { startsWith: 'E2E Categories ' } } });
    await prisma.budget.deleteMany({ where: { userId, categoryId: { in: createdCategoryIds } } });
    await prisma.category.deleteMany({ where: { userId, id: { in: createdCategoryIds } } });
    await app.close();
  });

  it('lists the seeded categories in the standard envelope, in a minimal shape', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/categories').expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.recommendations).toEqual([]);
    expect(response.body.data.categories.length).toBeGreaterThan(0);
    expect(response.body.data.categories).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: expect.any(String), name: 'Food' })]),
    );
    // Minimal view — color/icon/isDefault are out of scope for this phase.
    for (const category of response.body.data.categories) {
      expect(Object.keys(category).sort()).toEqual(['id', 'name']);
    }
  });

  // The "user with no categories" scenario is covered by
  // category-management.capability.spec.ts (in-memory fake repository) —
  // the single-user model stamps every e2e request with the seeded user,
  // which always has categories, so that state can't be produced end-to-end
  // here without deleting seed data other suites depend on.

  describe('POST /categories', () => {
    it('creates a category and returns the minimal shape', async () => {
      const name = uniqueName('E2E Categories Create');

      const response = await request(app.getHttpServer())
        .post('/api/v1/categories')
        .send({ name })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual({ id: expect.any(String), name });
      createdCategoryIds.push(response.body.data.id);
    });

    it('rejects an empty name with a fieldless VALIDATION_ERROR', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/categories')
        .send({ name: '' })
        .expect(400);

      expect(response.body.errors[0].code).toBe('VALIDATION_ERROR');
    });

    it('rejects a name longer than 50 characters', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/categories')
        .send({ name: 'a'.repeat(51) })
        .expect(400);

      expect(response.body.errors[0].code).toBe('VALIDATION_ERROR');
    });

    it('rejects a duplicate name with CATEGORY_ALREADY_EXISTS (409)', async () => {
      const name = uniqueName('E2E Categories Duplicate');
      const first = await request(app.getHttpServer()).post('/api/v1/categories').send({ name }).expect(201);
      createdCategoryIds.push(first.body.data.id);

      const response = await request(app.getHttpServer()).post('/api/v1/categories').send({ name }).expect(409);

      expect(response.body.errors[0]).toMatchObject({ code: 'CATEGORY_ALREADY_EXISTS', field: 'name' });
    });
  });

  describe('PUT /categories/:id', () => {
    it('renames an existing category', async () => {
      const created = await request(app.getHttpServer())
        .post('/api/v1/categories')
        .send({ name: uniqueName('E2E Categories Update') })
        .expect(201);
      createdCategoryIds.push(created.body.data.id);

      const newName = uniqueName('E2E Categories Renamed');
      const response = await request(app.getHttpServer())
        .put(`/api/v1/categories/${created.body.data.id}`)
        .send({ name: newName })
        .expect(200);

      expect(response.body.data).toEqual({ id: created.body.data.id, name: newName });
    });

    it('returns CATEGORY_NOT_FOUND (404) for a non-existent category', async () => {
      const response = await request(app.getHttpServer())
        .put(`/api/v1/categories/${randomUUID()}`)
        .send({ name: 'Anything' })
        .expect(404);

      expect(response.body.errors[0].code).toBe('CATEGORY_NOT_FOUND');
    });

    it('returns CATEGORY_ALREADY_EXISTS (409) when the new name collides with another category', async () => {
      const nameA = uniqueName('E2E Categories CollideA');
      const nameB = uniqueName('E2E Categories CollideB');
      const a = await request(app.getHttpServer()).post('/api/v1/categories').send({ name: nameA }).expect(201);
      const b = await request(app.getHttpServer()).post('/api/v1/categories').send({ name: nameB }).expect(201);
      createdCategoryIds.push(a.body.data.id, b.body.data.id);

      const response = await request(app.getHttpServer())
        .put(`/api/v1/categories/${b.body.data.id}`)
        .send({ name: nameA })
        .expect(409);

      expect(response.body.errors[0]).toMatchObject({ code: 'CATEGORY_ALREADY_EXISTS', field: 'name' });
    });

    it('allows renaming a default category, then restores it', async () => {
      const datingCategory = await prisma.category.findFirstOrThrow({ where: { userId, name: 'Dating' } });
      const temporaryName = uniqueName('E2E Categories Dating Renamed');

      const response = await request(app.getHttpServer())
        .put(`/api/v1/categories/${datingCategory.id}`)
        .send({ name: temporaryName })
        .expect(200);

      expect(response.body.data).toEqual({ id: datingCategory.id, name: temporaryName });

      await request(app.getHttpServer())
        .put(`/api/v1/categories/${datingCategory.id}`)
        .send({ name: 'Dating' })
        .expect(200);
    });
  });

  describe('DELETE /categories/:id', () => {
    it('deletes a category with no expenses or budgets (200, data: null)', async () => {
      const created = await request(app.getHttpServer())
        .post('/api/v1/categories')
        .send({ name: uniqueName('E2E Categories Delete') })
        .expect(201);

      const response = await request(app.getHttpServer())
        .delete(`/api/v1/categories/${created.body.data.id}`)
        .expect(200);

      expect(response.body).toEqual({ success: true, data: null, recommendations: [], warnings: [] });

      const list = await request(app.getHttpServer()).get('/api/v1/categories').expect(200);
      expect(list.body.data.categories.map((c: { id: string }) => c.id)).not.toContain(created.body.data.id);
    });

    it('returns CATEGORY_NOT_FOUND (404) for a non-existent category', async () => {
      const response = await request(app.getHttpServer()).delete(`/api/v1/categories/${randomUUID()}`).expect(404);

      expect(response.body.errors[0].code).toBe('CATEGORY_NOT_FOUND');
    });

    it('returns CATEGORY_IS_DEFAULT (422) for a default category', async () => {
      const foodCategory = await prisma.category.findFirstOrThrow({ where: { userId, name: 'Food' } });

      const response = await request(app.getHttpServer())
        .delete(`/api/v1/categories/${foodCategory.id}`)
        .expect(422);

      expect(response.body.errors[0].code).toBe('CATEGORY_IS_DEFAULT');
    });

    it('returns CATEGORY_IN_USE (422) when the category has an active expense', async () => {
      const created = await request(app.getHttpServer())
        .post('/api/v1/categories')
        .send({ name: uniqueName('E2E Categories InUseExpense') })
        .expect(201);
      const categoryId = created.body.data.id;
      createdCategoryIds.push(categoryId);

      await prisma.expense.create({
        data: {
          id: randomUUID(),
          userId,
          categoryId,
          description: 'E2E Categories in-use expense',
          amount: 1000,
          occurredAt: new Date(Date.UTC(currentYear, currentMonth - 1, 5)),
          source: 'test',
        },
      });

      const response = await request(app.getHttpServer()).delete(`/api/v1/categories/${categoryId}`).expect(422);

      expect(response.body.errors[0].code).toBe('CATEGORY_IN_USE');
    });

    it('returns CATEGORY_IN_USE (422) when the category has a budget', async () => {
      const created = await request(app.getHttpServer())
        .post('/api/v1/categories')
        .send({ name: uniqueName('E2E Categories InUseBudget') })
        .expect(201);
      const categoryId = created.body.data.id;
      createdCategoryIds.push(categoryId);

      await prisma.budget.create({
        data: {
          id: randomUUID(),
          userId,
          categoryId,
          planningMonth: currentMonth,
          planningYear: currentYear,
          limitAmount: 10000,
        },
      });

      const response = await request(app.getHttpServer()).delete(`/api/v1/categories/${categoryId}`).expect(422);

      expect(response.body.errors[0].code).toBe('CATEGORY_IN_USE');
    });

    it('is not blocked by a category referenced only by a soft-deleted expense', async () => {
      const created = await request(app.getHttpServer())
        .post('/api/v1/categories')
        .send({ name: uniqueName('E2E Categories SoftDeleted') })
        .expect(201);
      const categoryId = created.body.data.id;

      await prisma.expense.create({
        data: {
          id: randomUUID(),
          userId,
          categoryId,
          description: 'E2E Categories soft-deleted expense',
          amount: 1000,
          occurredAt: new Date(Date.UTC(currentYear, currentMonth - 1, 5)),
          source: 'test',
          deletedAt: new Date(),
        },
      });

      await request(app.getHttpServer()).delete(`/api/v1/categories/${categoryId}`).expect(200);
    });
  });

  describe('GET /categories/suggest (Phase 3.7 — Better Categorization)', () => {
    it('returns null for a merchant with no expense history', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/categories/suggest')
        .query({ merchant: uniqueName('E2E Categories Unknown Merchant') })
        .expect(200);

      expect(response.body.data).toBeNull();
    });

    it('returns the most frequent category for a merchant, case-insensitively', async () => {
      const foodCategory = await prisma.category.findFirstOrThrow({ where: { userId, name: 'Food' } });
      const datingCategory = await prisma.category.findFirstOrThrow({ where: { userId, name: 'Dating' } });
      const merchant = uniqueName('E2E Categories McDonalds');

      await prisma.expense.createMany({
        data: [
          {
            id: randomUUID(),
            userId,
            categoryId: foodCategory.id,
            description: 'E2E Categories lunch',
            merchant,
            amount: 2000,
            occurredAt: new Date(Date.UTC(currentYear, currentMonth - 1, 3)),
            source: 'test',
          },
          {
            id: randomUUID(),
            userId,
            categoryId: foodCategory.id,
            description: 'E2E Categories lunch again',
            merchant,
            amount: 2000,
            occurredAt: new Date(Date.UTC(currentYear, currentMonth - 1, 10)),
            source: 'test',
          },
          {
            id: randomUUID(),
            userId,
            categoryId: datingCategory.id,
            description: 'E2E Categories date night',
            merchant,
            amount: 5000,
            occurredAt: new Date(Date.UTC(currentYear, currentMonth - 1, 15)),
            source: 'test',
          },
        ],
      });

      const response = await request(app.getHttpServer())
        .get('/api/v1/categories/suggest')
        .query({ merchant: merchant.toUpperCase() })
        .expect(200);

      expect(response.body.data).toEqual({
        merchant: merchant.toUpperCase(),
        categoryId: foodCategory.id,
        occurrences: 2,
        totalMatches: 3,
        source: 'history',
      });
    });

    it('prefers an explicit correction over conflicting expense-history majority (Phase 3.8)', async () => {
      const foodCategory = await prisma.category.findFirstOrThrow({ where: { userId, name: 'Food' } });
      const datingCategory = await prisma.category.findFirstOrThrow({ where: { userId, name: 'Dating' } });
      const merchant = uniqueName('E2E Categories Steakhouse');

      // Three Food expenses (majority history), one later corrected to Dating.
      const expenses = await Promise.all(
        [1, 2, 3].map((day) =>
          prisma.expense.create({
            data: {
              id: randomUUID(),
              userId,
              categoryId: foodCategory.id,
              description: 'E2E Categories dinner',
              merchant,
              amount: 8000,
              occurredAt: new Date(Date.UTC(currentYear, currentMonth - 1, day)),
              source: 'test',
            },
          }),
        ),
      );

      await request(app.getHttpServer())
        .put(`/api/v1/expenses/${expenses[0].id}`)
        .send({ categoryId: datingCategory.id })
        .expect(200);

      const response = await request(app.getHttpServer())
        .get('/api/v1/categories/suggest')
        .query({ merchant })
        .expect(200);

      expect(response.body.data).toEqual({
        merchant,
        categoryId: datingCategory.id,
        occurrences: 1,
        totalMatches: 1,
        source: 'correction',
      });
    });

    it('rejects an empty merchant with a validation error', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/categories/suggest')
        .query({ merchant: '' })
        .expect(400);

      expect(response.body.errors[0].code).toBe('VALIDATION_ERROR');
    });
  });
});
