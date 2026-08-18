import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from '../../../core/api/api.service';
import { ApiError, ChatMessage, ChatReply } from '../../../core/models';

function createMessage(role: ChatMessage['role'], text: string): ChatMessage {
  return { id: crypto.randomUUID(), role, text, timestamp: new Date().toISOString() };
}

// Feature-scoped (NOT providedIn: 'root'), same family as the other
// stores. The simplest of the five: no GET, no filter, no pagination —
// `messages` is a purely client-side accumulator (the backend keeps its
// own short-term memory server-side and returns one reply per call, see
// core/models/chat.model.ts). Nothing here is persisted across a page
// reload; `clear()` only ever touches this local signal.
@Injectable()
export class ChatStore {
  private readonly api = inject(ApiService);

  private readonly _messages = signal<ChatMessage[]>([]);
  private readonly _sending = signal(false);
  private readonly _error = signal<string | null>(null);

  readonly messages = this._messages.asReadonly();
  readonly sending = this._sending.asReadonly();
  readonly error = this._error.asReadonly();

  // 1) appends the user's message immediately (optimistic — it genuinely
  // was sent, there's no server-side resource state being misrepresented
  // here, unlike Expense/Budget mutations), 2) POSTs it.
  sendMessage(text: string): void {
    const trimmed = text.trim();
    if (!trimmed) {
      return;
    }

    this._messages.set([...this._messages(), createMessage('user', trimmed)]);
    this._error.set(null);
    this.request(trimmed);
  }

  // Re-sends the last user message's text without re-appending a duplicate
  // user bubble — used by the message list's per-turn retry action.
  retry(): void {
    const lastUserMessage = [...this._messages()].reverse().find((m) => m.role === 'user');
    if (!lastUserMessage) {
      return;
    }
    this._error.set(null);
    this.request(lastUserMessage.text);
  }

  clear(): void {
    this._messages.set([]);
    this._error.set(null);
    this._sending.set(false);
  }

  private request(text: string): void {
    this._sending.set(true);

    this.api.post<ChatReply>('/chat', { message: text }).subscribe({
      next: (result) => {
        this._messages.set([...this._messages(), createMessage('assistant', result.data.message)]);
        this._sending.set(false);
      },
      error: (error: ApiError) => {
        this._error.set(error.friendlyMessage);
        this._sending.set(false);
      },
    });
  }
}
