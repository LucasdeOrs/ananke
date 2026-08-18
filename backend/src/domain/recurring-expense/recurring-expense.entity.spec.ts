import { DomainException } from '../shared/domain-exception';
import { RecurringExpense } from './recurring-expense.entity';

function baseProps() {
  return {
    userId: 'user-1',
    categoryId: 'category-1',
    description: 'Netflix',
    amount: 4990,
    frequency: 'monthly',
    startDate: new Date('2026-01-15T00:00:00Z'),
  };
}

describe('RecurringExpense', () => {
  it('registers a valid recurring expense', () => {
    const recurringExpense = RecurringExpense.register(baseProps());

    expect(recurringExpense.id).toBeDefined();
    expect(recurringExpense.description).toBe('Netflix');
    expect(recurringExpense.amount.value).toBe(4990);
    expect(recurringExpense.frequency).toBe('monthly');
    expect(recurringExpense.startDate).toEqual(new Date('2026-01-15T00:00:00Z'));
    expect(recurringExpense.endDate).toBeUndefined();
  });

  it('trims the description on register', () => {
    const recurringExpense = RecurringExpense.register({ ...baseProps(), description: '  Netflix  ' });
    expect(recurringExpense.description).toBe('Netflix');
  });

  it('rejects an empty description', () => {
    expect(() => RecurringExpense.register({ ...baseProps(), description: '' })).toThrow(DomainException);
    expect(() => RecurringExpense.register({ ...baseProps(), description: '   ' })).toThrow(DomainException);
  });

  it('rejects a missing categoryId', () => {
    expect(() => RecurringExpense.register({ ...baseProps(), categoryId: '' })).toThrow(DomainException);
  });

  it('rejects an unsupported frequency', () => {
    expect(() => RecurringExpense.register({ ...baseProps(), frequency: 'weekly' })).toThrow(DomainException);
    try {
      RecurringExpense.register({ ...baseProps(), frequency: 'weekly' });
    } catch (error) {
      expect(error).toBeInstanceOf(DomainException);
      expect((error as DomainException).error.code).toBe('INVALID_FREQUENCY');
    }
  });

  it('rejects an invalid startDate', () => {
    expect(() => RecurringExpense.register({ ...baseProps(), startDate: new Date('invalid') })).toThrow(
      DomainException,
    );
  });

  it('rejects a zero or negative amount', () => {
    expect(() => RecurringExpense.register({ ...baseProps(), amount: 0 })).toThrow(DomainException);
    expect(() => RecurringExpense.register({ ...baseProps(), amount: -100 })).toThrow(DomainException);
  });

  it('accepts an endDate on or after startDate', () => {
    const recurringExpense = RecurringExpense.register({
      ...baseProps(),
      endDate: new Date('2026-01-15T00:00:00Z'),
    });
    expect(recurringExpense.endDate).toEqual(new Date('2026-01-15T00:00:00Z'));
  });

  it('rejects an endDate before startDate', () => {
    expect(() =>
      RecurringExpense.register({ ...baseProps(), endDate: new Date('2026-01-01T00:00:00Z') }),
    ).toThrow(DomainException);
  });

  it('updates description/amount/category/merchant and bumps updatedAt', () => {
    const recurringExpense = RecurringExpense.register(baseProps());
    const originalUpdatedAt = recurringExpense.updatedAt;

    recurringExpense.updateDescription('Netflix Premium');
    recurringExpense.updateAmount(5990);
    recurringExpense.updateCategory('category-2');
    recurringExpense.updateMerchant('Netflix Inc.');

    expect(recurringExpense.description).toBe('Netflix Premium');
    expect(recurringExpense.amount.value).toBe(5990);
    expect(recurringExpense.categoryId).toBe('category-2');
    expect(recurringExpense.merchant).toBe('Netflix Inc.');
    expect(recurringExpense.updatedAt.getTime()).toBeGreaterThanOrEqual(originalUpdatedAt.getTime());
  });

  it('rejects updating to an empty category', () => {
    const recurringExpense = RecurringExpense.register(baseProps());
    expect(() => recurringExpense.updateCategory('')).toThrow(DomainException);
  });

  it('updateEndDate accepts a valid date on/after startDate and rejects one before it', () => {
    const recurringExpense = RecurringExpense.register(baseProps());

    recurringExpense.updateEndDate(new Date('2026-06-15T00:00:00Z'));
    expect(recurringExpense.endDate).toEqual(new Date('2026-06-15T00:00:00Z'));

    expect(() => recurringExpense.updateEndDate(new Date('2025-01-01T00:00:00Z'))).toThrow(DomainException);
  });

  it('updateEndDate accepts undefined to clear the endDate', () => {
    const recurringExpense = RecurringExpense.register({
      ...baseProps(),
      endDate: new Date('2026-06-15T00:00:00Z'),
    });

    recurringExpense.updateEndDate(undefined);

    expect(recurringExpense.endDate).toBeUndefined();
  });

  it('restores from persistence without re-validating business rules beyond Money', () => {
    const recurringExpense = RecurringExpense.fromPersistence({
      id: 'recurring-1',
      userId: 'user-1',
      categoryId: 'category-1',
      description: 'Netflix',
      amount: 4990,
      frequency: 'monthly',
      startDate: new Date('2026-01-15T00:00:00Z'),
      merchant: null,
      endDate: null,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    });

    expect(recurringExpense.id).toBe('recurring-1');
    expect(recurringExpense.merchant).toBeUndefined();
    expect(recurringExpense.endDate).toBeUndefined();
  });
});
