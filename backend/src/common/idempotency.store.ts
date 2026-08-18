import { Injectable } from '@nestjs/common';

interface StoredEntry {
  value: unknown;
  expiresAt: number;
}

const TTL_MS = 24 * 60 * 60 * 1000;

// In-memory only — no Redis, no table, lost on process restart, by design
// (same precedent as ConversationMemoryStore: single instance, no
// multi-instance deployment yet). Scoped by (userId, key) so two users can
// never collide on the same client-chosen key. `undefined` doubles as the
// "not found" sentinel — safe because every cached value here is a real
// capability result (ExpenseResult / WithRecommendations<...>), which is
// never itself `undefined`.
@Injectable()
export class IdempotencyStore {
  private readonly entries = new Map<string, StoredEntry>();

  get(userId: string, key: string): unknown | undefined {
    const storeKey = this.buildKey(userId, key);
    const entry = this.entries.get(storeKey);
    if (!entry) {
      return undefined;
    }
    if (entry.expiresAt < Date.now()) {
      this.entries.delete(storeKey);
      return undefined;
    }
    return entry.value;
  }

  set(userId: string, key: string, value: unknown): void {
    this.evictExpired();
    this.entries.set(this.buildKey(userId, key), { value, expiresAt: Date.now() + TTL_MS });
  }

  private buildKey(userId: string, key: string): string {
    return `${userId}:${key}`;
  }

  // Lazy cleanup on every write — avoids unbounded growth without needing a
  // background timer.
  private evictExpired(): void {
    const now = Date.now();
    for (const [storeKey, entry] of this.entries) {
      if (entry.expiresAt < now) {
        this.entries.delete(storeKey);
      }
    }
  }
}
