import { Inject, Injectable } from '@nestjs/common';
import { AI_PROVIDER, AiMessage, AiProviderPort, AiToolResult } from '../ai-provider.port';
import { WithRecommendations } from '../../common/with-recommendations';
import { CategoryRepository } from '../../domain/category/category.repository';
import { DomainException } from '../../domain/shared/domain-exception';
import { Recommendation } from '../../domain/recommendation/recommendation.model';
import { CapabilityOrchestrator } from '../../application/orchestrator/capability-orchestrator';
import { ChatResult } from '../../application/contracts/chat.contracts';
import { CATEGORY_REPOSITORY } from '../../infrastructure/persistence/tokens';
import { buildSystemPrompt } from '../prompt/system-prompt.builder';
import { ConversationMemoryStore } from './conversation-memory.store';

// Bounded so a confused model can't loop forever — a single user turn may
// trigger at most this many capability calls before we cut it off.
export const MAX_TOOL_ITERATIONS = 3;

const FALLBACK_MESSAGE =
  'I was not able to finish processing that request. Could you rephrase it or ask again?';

// Conversation Service (docs/System-architecture.md): coordinates the chat
// turn — builds AI context, calls the AI Provider, runs the bounded
// tool-use loop through the Capability Orchestrator, and returns the final
// answer. Contains no financial logic and no calculation of its own.
@Injectable()
export class ConversationService {
  constructor(
    @Inject(AI_PROVIDER) private readonly aiProvider: AiProviderPort,
    private readonly orchestrator: CapabilityOrchestrator,
    private readonly memory: ConversationMemoryStore,
    @Inject(CATEGORY_REPOSITORY) private readonly categories: CategoryRepository,
  ) {}

  async handleMessage(userId: string, userMessage: string): Promise<WithRecommendations<ChatResult>> {
    const categories = await this.categories.listByUser(userId);
    const systemPrompt = buildSystemPrompt(categories, new Date());
    const tools = this.orchestrator.getToolDefinitions();

    const history = this.memory.getHistory(userId);
    const messages: AiMessage[] = [
      ...history.map((turn): AiMessage => ({ role: turn.role, text: turn.text })),
      { role: 'user', text: userMessage },
    ];

    const collectedRecommendations: Recommendation[] = [];
    let finalMessage: string | null = null;

    for (let iteration = 0; iteration < MAX_TOOL_ITERATIONS && finalMessage === null; iteration++) {
      const decision = await this.aiProvider.converse({ systemPrompt, tools, messages });

      if (decision.kind === 'message') {
        // A blank/whitespace-only message is not a valid answer — retrying
        // with the exact same context would likely just reproduce it, so
        // fall back immediately instead of burning another iteration.
        finalMessage = decision.message.trim().length > 0 ? decision.message : FALLBACK_MESSAGE;
        break;
      }

      messages.push({ role: 'assistant', toolCalls: decision.toolCalls });

      const toolResults: AiToolResult[] = [];
      for (const call of decision.toolCalls) {
        try {
          const result = await this.orchestrator.execute(userId, call.name, call.input);
          collectedRecommendations.push(...result.recommendations);
          toolResults.push({ toolCallId: call.id, content: JSON.stringify(result.data), isError: false });
        } catch (error) {
          toolResults.push({ toolCallId: call.id, content: JSON.stringify(toContractError(error)), isError: true });
        }
      }
      messages.push({ role: 'tool_result', toolResults });
    }

    const message = finalMessage ?? FALLBACK_MESSAGE;

    this.memory.append(userId, { role: 'user', text: userMessage });
    this.memory.append(userId, { role: 'assistant', text: message });

    return new WithRecommendations({ message }, collectedRecommendations);
  }
}

function toContractError(error: unknown): { code: string; message: string } {
  if (error instanceof DomainException) {
    return { code: error.error.code, message: error.error.message };
  }
  return { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred while executing this action.' };
}
