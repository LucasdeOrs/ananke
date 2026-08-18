import { Injectable } from '@nestjs/common';

const MAX_TURNS_PER_USER = 10;

export interface ConversationTurn {
  role: 'user' | 'assistant';
  text: string;
}

// Runtime-only, in-memory short-term context. No Conversation table, no
// persistence — lost on process restart, by design (docs/Database-design.md:
// "Conversation messages are intentionally not stored in this version";
// approved decision for this phase).
@Injectable()
export class ConversationMemoryStore {
  private readonly turnsByUser = new Map<string, ConversationTurn[]>();

  getHistory(userId: string): ConversationTurn[] {
    return this.turnsByUser.get(userId) ?? [];
  }

  append(userId: string, turn: ConversationTurn): void {
    const turns = this.turnsByUser.get(userId) ?? [];
    turns.push(turn);
    while (turns.length > MAX_TURNS_PER_USER) {
      turns.shift();
    }
    this.turnsByUser.set(userId, turns);
  }
}
