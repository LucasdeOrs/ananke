// Abstraction over the AI provider (Claude, and in the future GPT/Gemini).
// The rest of the application depends only on this interface — nothing
// outside src/ai/providers knows this is Anthropic under the hood
// (docs/System-architecture.md: "AI is Replaceable").
export const AI_PROVIDER = Symbol('AI_PROVIDER');

export interface AiToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface AiToolCall {
  id: string;
  name: string;
  input: Record<string, unknown>;
}

export interface AiToolResult {
  toolCallId: string;
  content: string;
  isError: boolean;
}

// A conversation entry. Exactly one of text/toolCalls/toolResults is set,
// depending on role — kept as a plain interface rather than a discriminated
// union to keep construction in ConversationService simple.
export interface AiMessage {
  role: 'user' | 'assistant' | 'tool_result';
  text?: string;
  toolCalls?: AiToolCall[];
  toolResults?: AiToolResult[];
}

export interface AiConversationRequest {
  systemPrompt: string;
  tools: AiToolDefinition[];
  messages: AiMessage[];
}

// Either the AI wants to call one or more tools, or it has a final message
// for the user. There is no third "plain conversation" case — a message with
// no tool calls IS the plain-conversation response.
export type AiDecision =
  | { kind: 'tool_calls'; toolCalls: AiToolCall[] }
  | { kind: 'message'; message: string };

export interface AiProviderPort {
  converse(request: AiConversationRequest): Promise<AiDecision>;
}
