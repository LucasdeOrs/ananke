import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AI_PROVIDER, AiConversationRequest, AiDecision, AiProviderPort } from '../src/ai/ai-provider.port';
import { FakeAiProvider } from '../src/ai/providers/fake-ai.provider';
import { ContractErrorFilter } from '../src/common/contract-error.filter';
import { ResponseInterceptor } from '../src/common/response.interceptor';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';

// Lets each test script its own AiProviderPort behavior while the Nest app
// (and its real Postgres-backed capabilities) is built once for the suite.
class SwappableAiProvider implements AiProviderPort {
  current!: AiProviderPort;

  async converse(request: AiConversationRequest) {
    return this.current.converse(request);
  }
}

// Basic integration coverage for the AI Conversation Layer (POST /chat).
// Uses a deterministic FakeAiProvider to test the plumbing — routing,
// error feedback, the iteration cap, recommendations surfacing, memory —
// not real Claude language understanding (verified manually with a real key).
// Uses the "Shopping" category to avoid colliding with other e2e suites.
describe('Chat (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let swappable: SwappableAiProvider;
  let categoryId: string;
  const userId = process.env.SINGLE_USER_ID ?? '00000000-0000-4000-8000-000000000001';
  let originalProfile: { monthlyIncome: number; investmentGoal: number; currency: string; timezone: string };

  beforeAll(async () => {
    swappable = new SwappableAiProvider();

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AI_PROVIDER)
      .useValue(swappable)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.useGlobalInterceptors(new ResponseInterceptor());
    app.useGlobalFilters(new ContractErrorFilter());
    await app.init();

    prisma = app.get(PrismaService);

    const category = await prisma.category.findFirstOrThrow({ where: { userId, name: 'Shopping' } });
    categoryId = category.id;

    const profile = await prisma.financialProfile.findUniqueOrThrow({ where: { userId } });
    originalProfile = {
      monthlyIncome: profile.monthlyIncome,
      investmentGoal: profile.investmentGoal,
      currency: profile.currency,
      timezone: profile.timezone,
    };
    await prisma.financialProfile.update({
      where: { userId },
      data: { monthlyIncome: 500000, investmentGoal: 100000 },
    });
  });

  afterAll(async () => {
    await prisma.financialProfile.update({ where: { userId }, data: originalProfile });
    await app.close();
  });

  function script(decisions: AiDecision[]): FakeAiProvider {
    const fake = new FakeAiProvider(decisions);
    swappable.current = fake;
    return fake;
  }

  it('responds directly, without calling any capability, when the AI decides no tool is needed', async () => {
    const fake = script([{ kind: 'message', message: 'Olá! Como posso ajudar com suas finanças hoje?' }]);

    const response = await request(app.getHttpServer())
      .post('/api/v1/chat')
      .send({ message: 'Olá' })
      .expect(201);

    expect(response.body.success).toBe(true);
    expect(response.body.data.message).toBe('Olá! Como posso ajudar com suas finanças hoje?');
    expect(response.body.recommendations).toEqual([]);
    expect(fake.receivedRequests).toHaveLength(1);
  });

  it('executes purchase_simulation end-to-end and surfaces its recommendations at the top level', async () => {
    const fake = script([
      {
        kind: 'tool_calls',
        toolCalls: [{ id: 'call-1', name: 'simulate_purchase', input: { amount: 10000, categoryId } }],
      },
      { kind: 'message', message: 'Sim, essa compra cabe no seu orçamento.' },
    ]);

    const response = await request(app.getHttpServer())
      .post('/api/v1/chat')
      .send({ message: 'Posso comprar algo de 100 reais?' })
      .expect(201);

    expect(response.body.data.message).toBe('Sim, essa compra cabe no seu orçamento.');
    expect(response.body.recommendations).toEqual([expect.objectContaining({ type: 'SAFE_TO_SPEND' })]);

    // Confirm the real capability actually ran: the tool_result fed back to
    // the AI must contain the real simulation numbers, not a stub.
    const toolResultRequest = fake.receivedRequests[1];
    const toolResultMessage = toolResultRequest.messages.find((m) => m.role === 'tool_result');
    const toolResultPayload = JSON.parse(toolResultMessage!.toolResults![0].content);
    expect(toolResultPayload.affordable).toBe(true);
  });

  it('executes get_projection (Financial Planning) end-to-end', async () => {
    const fake = script([
      { kind: 'tool_calls', toolCalls: [{ id: 'call-1', name: 'get_projection', input: {} }] },
      { kind: 'message', message: 'Seu saldo projetado está saudável.' },
    ]);

    const response = await request(app.getHttpServer())
      .post('/api/v1/chat')
      .send({ message: 'Quanto posso gastar esse mês?' })
      .expect(201);

    expect(response.body.data.message).toBe('Seu saldo projetado está saudável.');
    const toolResultMessage = fake.receivedRequests[1].messages.find((m) => m.role === 'tool_result');
    const payload = JSON.parse(toolResultMessage!.toolResults![0].content);
    expect(payload.monthlyIncome).toBe(500000);
  });

  it('executes get_profile (financial query) end-to-end', async () => {
    const fake = script([
      { kind: 'tool_calls', toolCalls: [{ id: 'call-1', name: 'get_profile', input: {} }] },
      { kind: 'message', message: 'Sua renda mensal é de R$5.000.' },
    ]);

    const response = await request(app.getHttpServer())
      .post('/api/v1/chat')
      .send({ message: 'Qual minha situação financeira?' })
      .expect(201);

    expect(response.body.data.message).toBe('Sua renda mensal é de R$5.000.');
    const toolResultMessage = fake.receivedRequests[1].messages.find((m) => m.role === 'tool_result');
    const payload = JSON.parse(toolResultMessage!.toolResults![0].content);
    expect(payload.monthlyIncome).toBe(500000);
  });

  it('feeds a real CATEGORY_NOT_FOUND error back to the AI instead of failing the request', async () => {
    const fake = script([
      {
        kind: 'tool_calls',
        toolCalls: [
          {
            id: 'call-1',
            name: 'simulate_purchase',
            input: { amount: 10000, categoryId: '00000000-0000-4000-8000-999999999999' },
          },
        ],
      },
      { kind: 'message', message: 'Essa categoria não existe — pode confirmar qual você quis dizer?' },
    ]);

    const response = await request(app.getHttpServer())
      .post('/api/v1/chat')
      .send({ message: 'Posso comprar algo de 100 reais na categoria X?' })
      .expect(201);

    expect(response.body.data.message).toContain('não existe');
    const toolResultMessage = fake.receivedRequests[1].messages.find((m) => m.role === 'tool_result');
    expect(toolResultMessage?.toolResults?.[0].isError).toBe(true);
    expect(toolResultMessage?.toolResults?.[0].content).toContain('CATEGORY_NOT_FOUND');
  });

  it('feeds INVALID_CAPABILITY_PARAMETERS back when the AI omits a required field', async () => {
    const fake = script([
      {
        kind: 'tool_calls',
        toolCalls: [{ id: 'call-1', name: 'register_expense', input: { description: 'Café' } }],
      },
      { kind: 'message', message: 'Preciso do valor e da data para registrar essa despesa.' },
    ]);

    const response = await request(app.getHttpServer())
      .post('/api/v1/chat')
      .send({ message: 'Anota um café aí' })
      .expect(201);

    expect(response.body.data.message).toContain('valor');
    const toolResultMessage = fake.receivedRequests[1].messages.find((m) => m.role === 'tool_result');
    expect(toolResultMessage?.toolResults?.[0].isError).toBe(true);
    expect(toolResultMessage?.toolResults?.[0].content).toContain('INVALID_CAPABILITY_PARAMETERS');
  });

  it('rejects an unknown tool name safely instead of crashing the request', async () => {
    const fake = script([
      { kind: 'tool_calls', toolCalls: [{ id: 'call-1', name: 'delete_everything', input: {} }] },
      { kind: 'message', message: 'Não consigo fazer isso.' },
    ]);

    const response = await request(app.getHttpServer())
      .post('/api/v1/chat')
      .send({ message: 'apague tudo' })
      .expect(201);

    expect(response.body.data.message).toBe('Não consigo fazer isso.');
    const toolResultMessage = fake.receivedRequests[1].messages.find((m) => m.role === 'tool_result');
    expect(toolResultMessage?.toolResults?.[0].content).toContain('UNKNOWN_CAPABILITY_ACTION');
  });

  it('stops after the iteration cap and returns the fallback message', async () => {
    const fake = script([
      { kind: 'tool_calls', toolCalls: [{ id: 'call-1', name: 'get_profile', input: {} }] },
      { kind: 'tool_calls', toolCalls: [{ id: 'call-2', name: 'get_profile', input: {} }] },
      { kind: 'tool_calls', toolCalls: [{ id: 'call-3', name: 'get_profile', input: {} }] },
    ]);

    const response = await request(app.getHttpServer())
      .post('/api/v1/chat')
      .send({ message: 'continue indefinidamente' })
      .expect(201);

    expect(response.body.data.message).toMatch(/not able to finish/i);
    expect(fake.receivedRequests).toHaveLength(3);
  });

  it('falls back to a real answer instead of showing a blank Claude response', async () => {
    const fake = script([{ kind: 'message', message: '   ' }]);

    const response = await request(app.getHttpServer())
      .post('/api/v1/chat')
      .send({ message: 'Oi' })
      .expect(201);

    expect(response.body.data.message).toMatch(/not able to finish/i);
    expect(fake.receivedRequests).toHaveLength(1);
  });

  it('executes create_category (Phase 3.5 — Category Management) end-to-end', async () => {
    const fake = script([
      { kind: 'tool_calls', toolCalls: [{ id: 'call-1', name: 'create_category', input: { name: 'E2E Chat Category' } }] },
      { kind: 'message', message: 'Categoria criada!' },
    ]);

    const response = await request(app.getHttpServer())
      .post('/api/v1/chat')
      .send({ message: 'Cria uma categoria nova pra mim' })
      .expect(201);

    expect(response.body.data.message).toBe('Categoria criada!');
    const toolResultMessage = fake.receivedRequests[1].messages.find((m) => m.role === 'tool_result');
    const payload = JSON.parse(toolResultMessage!.toolResults![0].content);
    expect(payload.name).toBe('E2E Chat Category');

    await prisma.category.deleteMany({ where: { userId, name: 'E2E Chat Category' } });
  });

  it('executes get_monthly_insights (Phase 3.6 — Financial Insights) end-to-end', async () => {
    const fake = script([
      { kind: 'tool_calls', toolCalls: [{ id: 'call-1', name: 'get_monthly_insights', input: {} }] },
      { kind: 'message', message: 'Você gastou R$5.000 esse mês.' },
    ]);

    const response = await request(app.getHttpServer())
      .post('/api/v1/chat')
      .send({ message: 'Resume meu mês' })
      .expect(201);

    expect(response.body.data.message).toBe('Você gastou R$5.000 esse mês.');
    const toolResultMessage = fake.receivedRequests[1].messages.find((m) => m.role === 'tool_result');
    const payload = JSON.parse(toolResultMessage!.toolResults![0].content);
    expect(payload).toHaveProperty('totalSpent');
    expect(payload).toHaveProperty('budgetHealth');
  });

  it('executes suggest_category_for_merchant (Phase 3.7 — Better Categorization) end-to-end', async () => {
    const fake = script([
      { kind: 'tool_calls', toolCalls: [{ id: 'call-1', name: 'suggest_category_for_merchant', input: { merchant: 'E2E Chat Unknown Merchant' } }] },
      { kind: 'message', message: 'Não tenho histórico desse estabelecimento ainda.' },
    ]);

    const response = await request(app.getHttpServer())
      .post('/api/v1/chat')
      .send({ message: 'Anota um Uber de 30 reais' })
      .expect(201);

    expect(response.body.data.message).toBe('Não tenho histórico desse estabelecimento ainda.');
    const toolResultMessage = fake.receivedRequests[1].messages.find((m) => m.role === 'tool_result');
    expect(toolResultMessage!.toolResults![0].content).toBe('null');
  });

  it('rejects an empty message with a validation error', async () => {
    const response = await request(app.getHttpServer()).post('/api/v1/chat').send({ message: '' }).expect(400);

    expect(response.body.success).toBe(false);
    expect(response.body.errors[0].code).toBe('VALIDATION_ERROR');
  });

  it('persists short-term conversation memory across two separate requests', async () => {
    script([{ kind: 'message', message: 'Prazer, Lucas!' }]);
    await request(app.getHttpServer()).post('/api/v1/chat').send({ message: 'Meu nome é Lucas' }).expect(201);

    const fake = script([{ kind: 'message', message: 'Seu nome é Lucas.' }]);
    await request(app.getHttpServer()).post('/api/v1/chat').send({ message: 'Qual meu nome?' }).expect(201);

    const secondRequest = fake.receivedRequests[0];
    expect(secondRequest.messages.some((m) => m.role === 'user' && m.text === 'Meu nome é Lucas')).toBe(true);
    expect(secondRequest.messages.some((m) => m.role === 'assistant' && m.text === 'Prazer, Lucas!')).toBe(true);
  });

  // Must stay the LAST test in this file: the ThrottlerGuard's in-memory
  // bucket is shared by every POST /chat call made against this app instance
  // (same IP, same route) for the whole suite. By this point the prior tests
  // above have already used 15 of the 20 req/min budget — 5 more requests
  // reach the limit exactly, and the next one must be rejected.
  it('rate-limits POST /chat once the 20 requests/minute budget is exhausted', async () => {
    script(Array.from({ length: 5 }, () => ({ kind: 'message' as const, message: 'ok' })));
    for (let i = 0; i < 5; i++) {
      await request(app.getHttpServer()).post('/api/v1/chat').send({ message: 'oi' }).expect(201);
    }

    const response = await request(app.getHttpServer())
      .post('/api/v1/chat')
      .send({ message: 'oi' })
      .expect(429);

    expect(response.body.success).toBe(false);
    expect(response.body.errors[0].code).toBe('RATE_LIMIT_EXCEEDED');
  });
});
