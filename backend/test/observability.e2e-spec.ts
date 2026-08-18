import { randomUUID } from 'node:crypto';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AI_PROVIDER } from '../src/ai/ai-provider.port';
import { FakeAiProvider } from '../src/ai/providers/fake-ai.provider';
import { ContractErrorFilter } from '../src/common/contract-error.filter';
import { ResponseInterceptor } from '../src/common/response.interceptor';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';

// Phase 1.7 — Production Readiness / Observability. Covers the 4 scenarios
// from the approved plan: a normal request carries request-context headers;
// a validation error keeps the standard error shape; Idempotency-Key
// prevents a duplicate expense; POST /chat keeps its contract intact.
// Uses the "Housing" category to avoid colliding with fixtures used by
// other e2e suites.
describe('Observability (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let categoryId: string;
  const userId = process.env.SINGLE_USER_ID ?? '00000000-0000-4000-8000-000000000001';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AI_PROVIDER)
      .useValue(new FakeAiProvider([{ kind: 'message', message: 'Hello.' }]))
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.useGlobalInterceptors(new ResponseInterceptor());
    app.useGlobalFilters(new ContractErrorFilter());
    await app.init();

    prisma = app.get(PrismaService);
    const category = await prisma.category.findFirstOrThrow({ where: { userId, name: 'Housing' } });
    categoryId = category.id;
  });

  afterAll(async () => {
    await prisma.expense.deleteMany({ where: { userId, description: { startsWith: 'Observability test ' } } });
    await app.close();
  });

  describe('Case 1 — normal request', () => {
    it('responds successfully and carries request-context headers', async () => {
      const response = await request(app.getHttpServer()).get('/api/v1/budgets').expect(200);

      expect(response.body.success).toBe(true);
      expect(response.headers['x-request-id']).toEqual(expect.any(String));
      expect(response.headers['x-correlation-id']).toEqual(expect.any(String));
    });

    it('echoes a client-supplied X-Correlation-Id instead of generating a new one', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/budgets')
        .set('X-Correlation-Id', 'client-correlation-123')
        .expect(200);

      expect(response.headers['x-correlation-id']).toBe('client-correlation-123');
    });

    it('generates a fresh X-Request-Id on every request, even with the same correlation id', async () => {
      const first = await request(app.getHttpServer())
        .get('/api/v1/budgets')
        .set('X-Correlation-Id', 'same-correlation')
        .expect(200);
      const second = await request(app.getHttpServer())
        .get('/api/v1/budgets')
        .set('X-Correlation-Id', 'same-correlation')
        .expect(200);

      expect(first.headers['x-request-id']).not.toBe(second.headers['x-request-id']);
      expect(first.headers['x-correlation-id']).toBe('same-correlation');
      expect(second.headers['x-correlation-id']).toBe('same-correlation');
    });
  });

  describe('Case 2 — validation error', () => {
    it('keeps the standard error contract shape', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/expenses')
        .send({ amount: 1000, categoryId, occurredAt: '2026-08-01T12:00:00Z' }) // missing description
        .expect(400);

      expect(response.body).toEqual({
        success: false,
        errors: [expect.objectContaining({ code: 'VALIDATION_ERROR' })],
      });
      // Still carries the observability headers, even on an error response.
      expect(response.headers['x-request-id']).toEqual(expect.any(String));
    });
  });

  describe('Case 3 — Idempotency-Key on POST /expenses', () => {
    it('does not duplicate the expense when the same key is sent twice', async () => {
      const idempotencyKey = randomUUID();
      const payload = {
        description: 'Observability test rent',
        amount: 150000,
        categoryId,
        occurredAt: '2026-08-01T12:00:00Z',
      };

      const first = await request(app.getHttpServer())
        .post('/api/v1/expenses')
        .set('Idempotency-Key', idempotencyKey)
        .send(payload)
        .expect(201);

      const second = await request(app.getHttpServer())
        .post('/api/v1/expenses')
        .set('Idempotency-Key', idempotencyKey)
        .send(payload)
        .expect(201);

      expect(second.body.data.expense.id).toBe(first.body.data.expense.id);

      const count = await prisma.expense.count({
        where: { userId, description: 'Observability test rent' },
      });
      expect(count).toBe(1);
    });

    it('executes again for a different Idempotency-Key', async () => {
      const payload = {
        description: 'Observability test parking',
        amount: 5000,
        categoryId,
        occurredAt: '2026-08-01T12:00:00Z',
      };

      const first = await request(app.getHttpServer())
        .post('/api/v1/expenses')
        .set('Idempotency-Key', randomUUID())
        .send(payload)
        .expect(201);

      const second = await request(app.getHttpServer())
        .post('/api/v1/expenses')
        .set('Idempotency-Key', randomUUID())
        .send(payload)
        .expect(201);

      expect(second.body.data.expense.id).not.toBe(first.body.data.expense.id);

      const count = await prisma.expense.count({
        where: { userId, description: 'Observability test parking' },
      });
      expect(count).toBe(2);
    });
  });

  describe('Case 4 — POST /chat contract', () => {
    it('keeps the standard success envelope intact', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/chat')
        .send({ message: 'Oi' })
        .expect(201);

      expect(response.body).toEqual({
        success: true,
        data: { message: 'Hello.' },
        recommendations: [],
        warnings: [],
      });
      expect(response.headers['x-request-id']).toEqual(expect.any(String));
    });
  });
});
