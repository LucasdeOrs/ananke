import { DomainException } from '../shared/domain-exception';
import { Expense } from './expense.entity';

function baseProps() {
  return {
    userId: 'user-1',
    categoryId: 'category-1',
    description: 'Uber ride',
    amount: 3200,
    occurredAt: new Date('2026-08-01T12:00:00Z'),
    source: 'api',
  };
}

describe('Expense', () => {
  it('registers a valid expense', () => {
    const expense = Expense.register(baseProps());

    expect(expense.id).toBeDefined();
    expect(expense.amount.value).toBe(3200);
    expect(expense.isDeleted).toBe(false);
  });

  it('rejects a zero or negative amount', () => {
    expect(() => Expense.register({ ...baseProps(), amount: 0 })).toThrow(DomainException);
    expect(() => Expense.register({ ...baseProps(), amount: -100 })).toThrow(DomainException);
  });

  it('rejects a non-integer amount', () => {
    expect(() => Expense.register({ ...baseProps(), amount: 32.5 })).toThrow(DomainException);
  });

  it('rejects an empty description', () => {
    expect(() => Expense.register({ ...baseProps(), description: '   ' })).toThrow(DomainException);
  });

  it('rejects a missing category', () => {
    expect(() => Expense.register({ ...baseProps(), categoryId: '' })).toThrow(DomainException);
  });

  it('rejects an invalid occurredAt date', () => {
    expect(() => Expense.register({ ...baseProps(), occurredAt: new Date('not-a-date') })).toThrow(
      DomainException,
    );
  });

  it('updates fields through encapsulated methods and bumps updatedAt', () => {
    const expense = Expense.register(baseProps());
    const originalUpdatedAt = expense.updatedAt;

    expense.updateDescription('Uber to airport');
    expense.updateAmount(4500);
    expense.updateMerchant('Uber');

    expect(expense.description).toBe('Uber to airport');
    expect(expense.amount.value).toBe(4500);
    expect(expense.merchant).toBe('Uber');
    expect(expense.updatedAt.getTime()).toBeGreaterThanOrEqual(originalUpdatedAt.getTime());
  });

  it('soft-deletes by setting deletedAt instead of being removed', () => {
    const expense = Expense.register(baseProps());

    expense.markDeleted();

    expect(expense.isDeleted).toBe(true);
    expect(expense.deletedAt).toBeInstanceOf(Date);
  });
});
