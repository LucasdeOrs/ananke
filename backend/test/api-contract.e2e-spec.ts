import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AI_PROVIDER } from '../src/ai/ai-provider.port';
import { FakeAiProvider } from '../src/ai/providers/fake-ai.provider';
import { ContractErrorFilter } from '../src/common/contract-error.filter';
import { ResponseInterceptor } from '../src/common/response.interceptor';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';

// Dedicated contract-shape regression suite — distinct from the business-
// behavior e2e suites (expenses/budgets/planning/chat/categories.e2e-spec.ts),
// which already cover correctness of values. This file only asserts that the
// envelope and the key fields the frontend depends on are present, so it
// stays a stable reference for "is the contract still what we documented" —
// it deliberately avoids exact Object.keys() equality checks so the contract
// can grow (new optional fields) without this suite becoming a lock-step
// blocker. Uses the "Bills" category to avoid colliding with fixtures used
// by other e2e suites.
describe('API contract (e2e)', () => {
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
    const category = await prisma.category.findFirstOrThrow({ where: { userId, name: 'Bills' } });
    categoryId = category.id;
  });

  afterAll(async () => {
    await prisma.expense.deleteMany({ where: { userId, description: { startsWith: 'Contract test ' } } });
    await app.close();
  });

  describe('Expenses', () => {
    it('POST /expenses returns expense, updatedBudget and updatedProjection', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/expenses')
        .send({
          description: 'Contract test expense',
          amount: 1000,
          categoryId,
          occurredAt: '2026-08-01T12:00:00Z',
        })
        .expect(201);

      expect(response.body.data).toHaveProperty('expense');
      expect(response.body.data).toHaveProperty('updatedBudget');
      expect(response.body.data).toHaveProperty('updatedProjection');
      expect(response.body.data.expense).toHaveProperty('id');
    });
  });

  describe('Categories', () => {
    it('GET /categories returns a categories array with id and name on each item', async () => {
      const response = await request(app.getHttpServer()).get('/api/v1/categories').expect(200);

      expect(Array.isArray(response.body.data.categories)).toBe(true);
      expect(response.body.data.categories.length).toBeGreaterThan(0);
      for (const category of response.body.data.categories) {
        expect(category).toHaveProperty('id');
        expect(category).toHaveProperty('name');
      }
    });
  });

  describe('Chat', () => {
    it('POST /chat returns the full envelope: success, data, recommendations, warnings', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/chat')
        .send({ message: 'Oi' })
        .expect(201);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('recommendations');
      expect(response.body).toHaveProperty('warnings');
      expect(Array.isArray(response.body.recommendations)).toBe(true);
      expect(Array.isArray(response.body.warnings)).toBe(true);
    });
  });

  describe('Planning', () => {
    it('GET /planning/projection returns the full envelope', async () => {
      const response = await request(app.getHttpServer()).get('/api/v1/planning/projection').expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('recommendations');
      expect(response.body).toHaveProperty('warnings');
    });

    it('GET /planning/safe-to-spend returns the full envelope', async () => {
      const response = await request(app.getHttpServer()).get('/api/v1/planning/safe-to-spend').expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('recommendations');
      expect(response.body).toHaveProperty('warnings');
    });
  });

  describe('Errors', () => {
    it('returns the standard error envelope shape: success, errors[].code, errors[].message', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/expenses')
        .send({
          description: 'Contract test unknown category',
          amount: 1000,
          categoryId: '00000000-0000-4000-8000-999999999999',
          occurredAt: '2026-08-01T12:00:00Z',
        })
        .expect(404);

      expect(response.body).toHaveProperty('success', false);
      expect(Array.isArray(response.body.errors)).toBe(true);
      expect(response.body.errors[0]).toHaveProperty('code');
      expect(response.body.errors[0]).toHaveProperty('message');
    });
  });
});
