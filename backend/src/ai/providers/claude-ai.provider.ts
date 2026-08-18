import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';
import { DomainException } from '../../domain/shared/domain-exception';
import {
  AiConversationRequest,
  AiDecision,
  AiMessage,
  AiProviderPort,
  AiToolDefinition,
} from '../ai-provider.port';

const DEFAULT_MODEL = 'claude-sonnet-5';
const DEFAULT_MAX_TOKENS = 4096;
const DEFAULT_TIMEOUT_MS = 30_000;

// The only file in the application that knows about the Anthropic SDK.
// Encapsulates tool-use translation to/from the AiProviderPort's neutral
// shape; a future GPT/Gemini provider would implement the same port without
// touching anything else (docs/System-architecture.md: "AI is Replaceable").
@Injectable()
export class ClaudeAiProvider implements AiProviderPort {
  private readonly logger = new Logger(ClaudeAiProvider.name);
  private readonly client: Anthropic;
  private readonly model: string;
  private readonly maxTokens: number;

  constructor(config: ConfigService) {
    const timeout = Number(config.get<string>('ANTHROPIC_TIMEOUT_MS') ?? DEFAULT_TIMEOUT_MS);
    this.client = new Anthropic({ apiKey: config.get<string>('ANTHROPIC_API_KEY'), timeout });
    this.model = config.get<string>('ANTHROPIC_MODEL') ?? DEFAULT_MODEL;
    this.maxTokens = Number(config.get<string>('ANTHROPIC_MAX_TOKENS') ?? DEFAULT_MAX_TOKENS);
  }

  async converse(request: AiConversationRequest): Promise<AiDecision> {
    try {
      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: this.maxTokens,
        system: request.systemPrompt,
        tools: request.tools.map(toAnthropicTool),
        tool_choice: { type: 'auto' },
        messages: request.messages.map(toAnthropicMessage),
      });

      if (response.stop_reason === 'refusal') {
        throw new DomainException({
          code: 'AI_PROVIDER_REFUSAL',
          message: 'The AI provider declined to process this request.',
        });
      }

      const toolUseBlocks = response.content.filter(
        (block): block is Anthropic.ToolUseBlock => block.type === 'tool_use',
      );
      if (toolUseBlocks.length > 0) {
        return {
          kind: 'tool_calls',
          toolCalls: toolUseBlocks.map((block) => ({
            id: block.id,
            name: block.name,
            input: block.input as Record<string, unknown>,
          })),
        };
      }

      const textBlock = response.content.find(
        (block): block is Anthropic.TextBlock => block.type === 'text',
      );
      return { kind: 'message', message: textBlock?.text ?? '' };
    } catch (error) {
      if (error instanceof DomainException) {
        throw error;
      }
      // Anything else here — auth/config errors the SDK raises before ever
      // making a request, network failures, or a typed Anthropic.APIError —
      // means the AI provider could not be reached. This is the one file
      // that talks to Anthropic, so the boundary is deliberately broad: no
      // raw SDK error should ever escape it.
      this.logger.error(error instanceof Error ? error.stack : error);
      throw new DomainException({
        code: 'AI_PROVIDER_UNAVAILABLE',
        message: 'The AI provider is temporarily unavailable. Please try again shortly.',
      });
    }
  }
}

function toAnthropicTool(tool: AiToolDefinition): Anthropic.Tool {
  return {
    name: tool.name,
    description: tool.description,
    input_schema: tool.inputSchema as Anthropic.Tool.InputSchema,
  };
}

function toAnthropicMessage(message: AiMessage): Anthropic.MessageParam {
  if (message.role === 'user') {
    return { role: 'user', content: message.text ?? '' };
  }

  if (message.role === 'assistant') {
    if (message.toolCalls) {
      return {
        role: 'assistant',
        content: message.toolCalls.map((call) => ({
          type: 'tool_use',
          id: call.id,
          name: call.name,
          input: call.input,
        })),
      };
    }
    return { role: 'assistant', content: message.text ?? '' };
  }

  // 'tool_result' — Anthropic represents tool results as a user-role message
  // containing tool_result content blocks.
  return {
    role: 'user',
    content: (message.toolResults ?? []).map((result) => ({
      type: 'tool_result',
      tool_use_id: result.toolCallId,
      content: result.content,
      is_error: result.isError,
    })),
  };
}
