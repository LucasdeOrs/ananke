import { IdempotencyStore } from './idempotency.store';

describe('IdempotencyStore', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('returns undefined for a key that was never stored', () => {
    const store = new IdempotencyStore();

    expect(store.get('user-1', 'key-1')).toBeUndefined();
  });

  it('returns the same stored value on repeated reads with the same user/key', () => {
    const store = new IdempotencyStore();
    store.set('user-1', 'key-1', { expenseId: 'abc' });

    expect(store.get('user-1', 'key-1')).toEqual({ expenseId: 'abc' });
    expect(store.get('user-1', 'key-1')).toEqual({ expenseId: 'abc' });
  });

  it('does not collide across different keys for the same user', () => {
    const store = new IdempotencyStore();
    store.set('user-1', 'key-1', { expenseId: 'abc' });

    expect(store.get('user-1', 'key-2')).toBeUndefined();
  });

  it('does not collide across different users with the same key', () => {
    const store = new IdempotencyStore();
    store.set('user-1', 'key-1', { expenseId: 'abc' });

    expect(store.get('user-2', 'key-1')).toBeUndefined();
  });

  it('expires an entry once the 24h TTL has passed', () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-08-01T00:00:00Z'));
    const store = new IdempotencyStore();
    store.set('user-1', 'key-1', { expenseId: 'abc' });

    jest.setSystemTime(new Date('2026-08-02T00:00:01Z'));

    expect(store.get('user-1', 'key-1')).toBeUndefined();
  });

  it('still returns a value read just before the TTL expires', () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-08-01T00:00:00Z'));
    const store = new IdempotencyStore();
    store.set('user-1', 'key-1', { expenseId: 'abc' });

    jest.setSystemTime(new Date('2026-08-01T23:59:59Z'));

    expect(store.get('user-1', 'key-1')).toEqual({ expenseId: 'abc' });
  });
});
