import { randomUUID } from 'node:crypto';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { ContractErrorFilter } from '../src/common/contract-error.filter';
import { ResponseInterceptor } from '../src/common/response.interceptor';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';

// Integration coverage for the Goals API (Phase 3.3 — CRUD only, no
// progress/projectedCompletion), running against the real dev Postgres.
// Every fixture is cleaned up in afterAll. Ownership (a goal belonging to a
// different user) is covered by goal.service.spec.ts's in-memory fake — the
// single-user model stamps every e2e request with the same seeded user, so
// that scenario can't be produced end-to-end here.
describe('Goals (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const userId = process.env.SINGLE_USER_ID ?? '00000000-0000-4000-8000-000000000001';
  const now = new Date();
  const currentMonth = now.getUTCMonth() + 1;
  const currentYear = now.getUTCFullYear();

  const createdGoalIds: string[] = [];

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
    await prisma.goal.deleteMany({ where: { userId, id: { in: createdGoalIds } } });
    await app.close();
  });

  describe('POST /goals', () => {
    it('creates a goal and returns the minimal shape, no progress/projectedCompletion', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/goals')
        .send({ type: 'vacation', targetAmount: 200000, planningMonth: currentMonth, planningYear: currentYear })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual({
        id: expect.any(String),
        type: 'vacation',
        targetAmount: 200000,
        planningMonth: currentMonth,
        planningYear: currentYear,
      });
      createdGoalIds.push(response.body.data.id);
    });

    it('defaults to the current period when planningMonth/planningYear are omitted', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/goals')
        .send({ type: 'investment', targetAmount: 100000 })
        .expect(201);

      expect(response.body.data.planningMonth).toBe(currentMonth);
      expect(response.body.data.planningYear).toBe(currentYear);
      createdGoalIds.push(response.body.data.id);
    });

    it('accepts free-form type strings with no taxonomy', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/goals')
        .send({ type: 'reduce_uber_spending', targetAmount: 50000 })
        .expect(201);

      expect(response.body.data.type).toBe('reduce_uber_spending');
      createdGoalIds.push(response.body.data.id);
    });

    it('rejects an empty type with a fieldless VALIDATION_ERROR', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/goals')
        .send({ type: '', targetAmount: 100000 })
        .expect(400);

      expect(response.body.errors[0].code).toBe('VALIDATION_ERROR');
    });

    it('rejects a type longer than 50 characters', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/goals')
        .send({ type: 'a'.repeat(51), targetAmount: 100000 })
        .expect(400);

      expect(response.body.errors[0].code).toBe('VALIDATION_ERROR');
    });

    it('rejects a zero or negative targetAmount', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/goals')
        .send({ type: 'vacation', targetAmount: 0 })
        .expect(400);

      expect(response.body.errors[0].code).toBe('VALIDATION_ERROR');
    });

    it('rejects an out-of-range planningMonth', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/goals')
        .send({ type: 'vacation', targetAmount: 100000, planningMonth: 13 })
        .expect(400);

      expect(response.body.errors[0].code).toBe('VALIDATION_ERROR');
    });

    it('does NOT generate any recommendations (approved Phase 3.3 scope)', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/goals')
        .send({ type: 'vacation', targetAmount: 100000 })
        .expect(201);

      expect(response.body.recommendations).toEqual([]);
      createdGoalIds.push(response.body.data.id);
    });
  });

  describe('GET /goals', () => {
    it('lists only goals for the requested period', async () => {
      const otherMonth = currentMonth === 12 ? 1 : currentMonth + 1;
      const otherYear = currentMonth === 12 ? currentYear + 1 : currentYear;

      const inPeriod = await request(app.getHttpServer())
        .post('/api/v1/goals')
        .send({ type: 'vacation', targetAmount: 100000, planningMonth: currentMonth, planningYear: currentYear })
        .expect(201);
      const outOfPeriod = await request(app.getHttpServer())
        .post('/api/v1/goals')
        .send({ type: 'vacation', targetAmount: 100000, planningMonth: otherMonth, planningYear: otherYear })
        .expect(201);
      createdGoalIds.push(inPeriod.body.data.id, outOfPeriod.body.data.id);

      const response = await request(app.getHttpServer())
        .get('/api/v1/goals')
        .query({ month: currentMonth, year: currentYear })
        .expect(200);

      const ids = response.body.data.goals.map((g: { id: string }) => g.id);
      expect(ids).toContain(inPeriod.body.data.id);
      expect(ids).not.toContain(outOfPeriod.body.data.id);
    });

    it('defaults to the current period when no query is given', async () => {
      const created = await request(app.getHttpServer())
        .post('/api/v1/goals')
        .send({ type: 'vacation', targetAmount: 100000 })
        .expect(201);
      createdGoalIds.push(created.body.data.id);

      const response = await request(app.getHttpServer()).get('/api/v1/goals').expect(200);

      const ids = response.body.data.goals.map((g: { id: string }) => g.id);
      expect(ids).toContain(created.body.data.id);
    });
  });

  describe('PUT /goals/:id', () => {
    it('updates only the target amount', async () => {
      const created = await request(app.getHttpServer())
        .post('/api/v1/goals')
        .send({ type: 'vacation', targetAmount: 100000, planningMonth: currentMonth, planningYear: currentYear })
        .expect(201);
      createdGoalIds.push(created.body.data.id);

      const response = await request(app.getHttpServer())
        .put(`/api/v1/goals/${created.body.data.id}`)
        .send({ targetAmount: 250000 })
        .expect(200);

      expect(response.body.data).toEqual({
        id: created.body.data.id,
        type: 'vacation',
        targetAmount: 250000,
        planningMonth: currentMonth,
        planningYear: currentYear,
      });
    });

    it('ignores an attempt to change type/planningMonth/planningYear (whitelisted DTO)', async () => {
      const created = await request(app.getHttpServer())
        .post('/api/v1/goals')
        .send({ type: 'vacation', targetAmount: 100000, planningMonth: currentMonth, planningYear: currentYear })
        .expect(201);
      createdGoalIds.push(created.body.data.id);

      const response = await request(app.getHttpServer())
        .put(`/api/v1/goals/${created.body.data.id}`)
        .send({ targetAmount: 150000, type: 'investment', planningMonth: 1 })
        .expect(200);

      expect(response.body.data.type).toBe('vacation');
      expect(response.body.data.planningMonth).toBe(currentMonth);
    });

    it('returns GOAL_NOT_FOUND (404) for a non-existent goal', async () => {
      const response = await request(app.getHttpServer())
        .put(`/api/v1/goals/${randomUUID()}`)
        .send({ targetAmount: 100000 })
        .expect(404);

      expect(response.body.errors[0].code).toBe('GOAL_NOT_FOUND');
    });

    it('rejects a zero or negative targetAmount', async () => {
      const created = await request(app.getHttpServer())
        .post('/api/v1/goals')
        .send({ type: 'vacation', targetAmount: 100000 })
        .expect(201);
      createdGoalIds.push(created.body.data.id);

      const response = await request(app.getHttpServer())
        .put(`/api/v1/goals/${created.body.data.id}`)
        .send({ targetAmount: -1 })
        .expect(400);

      expect(response.body.errors[0].code).toBe('VALIDATION_ERROR');
    });
  });

  describe('DELETE /goals/:id', () => {
    it('deletes a goal (200, data: null)', async () => {
      const created = await request(app.getHttpServer())
        .post('/api/v1/goals')
        .send({ type: 'vacation', targetAmount: 100000, planningMonth: currentMonth, planningYear: currentYear })
        .expect(201);

      const response = await request(app.getHttpServer()).delete(`/api/v1/goals/${created.body.data.id}`).expect(200);

      expect(response.body).toEqual({ success: true, data: null, recommendations: [], warnings: [] });

      const list = await request(app.getHttpServer())
        .get('/api/v1/goals')
        .query({ month: currentMonth, year: currentYear })
        .expect(200);
      expect(list.body.data.goals.map((g: { id: string }) => g.id)).not.toContain(created.body.data.id);
    });

    it('returns GOAL_NOT_FOUND (404) for a non-existent goal', async () => {
      const response = await request(app.getHttpServer()).delete(`/api/v1/goals/${randomUUID()}`).expect(404);

      expect(response.body.errors[0].code).toBe('GOAL_NOT_FOUND');
    });
  });
});
