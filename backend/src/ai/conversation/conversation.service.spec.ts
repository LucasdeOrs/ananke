import { Category } from '../../domain/category/category.entity';
import { CategoryRepository } from '../../domain/category/category.repository';
import { DomainException } from '../../domain/shared/domain-exception';
import { WithRecommendations } from '../../common/with-recommendations';
import { FakeAiProvider } from '../providers/fake-ai.provider';
import { ConversationMemoryStore } from './conversation-memory.store';
import { ConversationService, MAX_TOOL_ITERATIONS } from './conversation.service';

const USER_ID = 'user-1';

class StubCategoryRepository implements Pick<CategoryRepository, 'listByUser'> {
  constructor(private readonly categories: Category[]) {}

  async listByUser(userId: string): Promise<Category[]> {
    return this.categories.filter((c) => c.userId === userId);
  }
}

function fakeCategory(id: string, userId: string, name: string): Category {
  return Category.fromPersistence({ id, userId, name, isDefault: false, createdAt: new Date(), updatedAt: new Date() });
}

function buildService(options: { aiProvider: FakeAiProvider; orchestratorExecute?: jest.Mock }) {
  const orchestrator = {
    getToolDefinitions: jest.fn().mockReturnValue([{ name: 'get_profile', description: 'd', inputSchema: {} }]),
    execute: options.orchestratorExecute ?? jest.fn(),
  };
  const memory = new ConversationMemoryStore();
  const categories = new StubCategoryRepository([fakeCategory('cat-1', USER_ID, 'Food')]);

  const service = new ConversationService(
    options.aiProvider,
    orchestrator as never,
    memory,
    categories as unknown as CategoryRepository,
  );

  return { service, orchestrator, memory };
}

describe('ConversationService', () => {
  it('returns the AI message directly when no tool call is made, without invoking the orchestrator', async () => {
    const aiProvider = new FakeAiProvider([{ kind: 'message', message: 'Hello! How can I help?' }]);
    const { service, orchestrator } = buildService({ aiProvider });

    const result = await service.handleMessage(USER_ID, 'Hello');

    expect(result.data.message).toBe('Hello! How can I help?');
    expect(result.recommendations).toEqual([]);
    expect(orchestrator.execute).not.toHaveBeenCalled();
  });

  it('executes a tool call and returns its recommendations alongside the follow-up message', async () => {
    const aiProvider = new FakeAiProvider([
      { kind: 'tool_calls', toolCalls: [{ id: 'call-1', name: 'get_profile', input: {} }] },
      { kind: 'message', message: 'Your income is R$5,000.' },
    ]);
    const orchestratorExecute = jest.fn().mockResolvedValue({
      data: { monthlyIncome: 500000 },
      recommendations: [{ type: 'SAFE_TO_SPEND', severity: 'info', title: 't', description: 'd' }],
    });
    const { service, orchestrator } = buildService({ aiProvider, orchestratorExecute });

    const result = await service.handleMessage(USER_ID, 'How much do I earn?');

    expect(orchestrator.execute).toHaveBeenCalledWith(USER_ID, 'get_profile', {});
    expect(result.data.message).toBe('Your income is R$5,000.');
    expect(result.recommendations).toEqual([
      { type: 'SAFE_TO_SPEND', severity: 'info', title: 't', description: 'd' },
    ]);
  });

  it('feeds a DomainException back to the AI as an error tool_result instead of throwing', async () => {
    const aiProvider = new FakeAiProvider([
      { kind: 'tool_calls', toolCalls: [{ id: 'call-1', name: 'simulate_purchase', input: {} }] },
      { kind: 'message', message: "That category doesn't seem to exist — could you clarify?" },
    ]);
    const orchestratorExecute = jest
      .fn()
      .mockRejectedValue(new DomainException({ code: 'CATEGORY_NOT_FOUND', message: 'not found' }));
    const { service } = buildService({ aiProvider, orchestratorExecute });

    const result = await service.handleMessage(USER_ID, 'Can I buy X?');

    expect(result.data.message).toBe("That category doesn't seem to exist — could you clarify?");
    // The second converse() call must have received the error as a tool_result.
    const secondRequest = aiProvider.receivedRequests[1];
    const toolResultMessage = secondRequest.messages.find((m) => m.role === 'tool_result');
    expect(toolResultMessage?.toolResults?.[0]).toMatchObject({
      toolCallId: 'call-1',
      isError: true,
    });
    expect(toolResultMessage?.toolResults?.[0].content).toContain('CATEGORY_NOT_FOUND');
  });

  it('stops after MAX_TOOL_ITERATIONS and returns a fallback message if the AI never concludes', async () => {
    const decisions = Array.from({ length: MAX_TOOL_ITERATIONS }, () => ({
      kind: 'tool_calls' as const,
      toolCalls: [{ id: 'call', name: 'get_profile', input: {} }],
    }));
    const aiProvider = new FakeAiProvider(decisions);
    const orchestratorExecute = jest.fn().mockResolvedValue({ data: {}, recommendations: [] });
    const { service } = buildService({ aiProvider, orchestratorExecute });

    const result = await service.handleMessage(USER_ID, 'Keep going forever');

    expect(result.data.message).toMatch(/not able to finish/i);
    expect(aiProvider.receivedRequests).toHaveLength(MAX_TOOL_ITERATIONS);
  });

  it('falls back immediately instead of accepting a blank message as valid, without retrying', async () => {
    const aiProvider = new FakeAiProvider([{ kind: 'message', message: '   ' }]);
    const { service, memory } = buildService({ aiProvider });

    const result = await service.handleMessage(USER_ID, 'Hi');

    expect(result.data.message).toMatch(/not able to finish/i);
    expect(aiProvider.receivedRequests).toHaveLength(1);
    expect(memory.getHistory(USER_ID)[1]).toMatchObject({ role: 'assistant' });
    expect(memory.getHistory(USER_ID)[1].text).toMatch(/not able to finish/i);
  });

  it('appends both the user message and the final answer to conversation memory', async () => {
    const aiProvider = new FakeAiProvider([{ kind: 'message', message: 'Sure thing.' }]);
    const { service, memory } = buildService({ aiProvider });

    await service.handleMessage(USER_ID, 'Hi there');

    const history = memory.getHistory(USER_ID);
    expect(history).toEqual([
      { role: 'user', text: 'Hi there' },
      { role: 'assistant', text: 'Sure thing.' },
    ]);
  });

  it('includes the user categories in the system prompt context', async () => {
    const aiProvider = new FakeAiProvider([{ kind: 'message', message: 'ok' }]);
    const { service } = buildService({ aiProvider });

    await service.handleMessage(USER_ID, 'Hi');

    expect(aiProvider.receivedRequests[0].systemPrompt).toContain('Food');
    expect(aiProvider.receivedRequests[0].systemPrompt).toContain('cat-1');
  });
});
