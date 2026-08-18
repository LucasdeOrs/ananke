import { Recommendation } from './recommendation.model';

// ChatReply mirrors the backend's ChatResult wire shape exactly
// (backend/src/application/contracts/chat.contracts.ts) — one reply per
// POST /chat call, no history included.
export interface ChatReply {
  message: string;
}

export interface SendChatMessageRequest {
  message: string;
}

// Frontend-only model: the backend has no concept of a message list (it
// keeps its own short-term memory server-side and returns one reply at a
// time) — this is how the UI accumulates a conversation thread locally.
// Deliberately not a copy of any backend type.
export type ChatRole = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: ChatRole;
  text: string;
  timestamp: string;
  recommendations?: Recommendation[];
}
