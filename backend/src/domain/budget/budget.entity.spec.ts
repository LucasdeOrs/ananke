import { DomainException } from '../shared/domain-exception';
import { Budget } from './budget.entity';

function baseProps() {
  return {
    userId: 'user-1',
    categoryId: 'category-1',
    planningMonth: 8,
    planningYear: 2026,
    limitAmount: 45000,
  };
}

describe('Budget', () => {
  it('registers a valid budget', () => {
    const budget = Budget.register(baseProps());

    expect(budget.id).toBeDefined();
    expect(budget.limitAmount.value).toBe(45000);
  });

  it('rejects a zero or negative limitAmount', () => {
    expect(() => Budget.register({ ...baseProps(), limitAmount: 0 })).toThrow(DomainException);
    expect(() => Budget.register({ ...baseProps(), limitAmount: -100 })).toThrow(DomainException);
  });

  it('rejects a non-integer limitAmount', () => {
    expect(() => Budget.register({ ...baseProps(), limitAmount: 450.5 })).toThrow(DomainException);
  });

  it('rejects a missing category', () => {
    expect(() => Budget.register({ ...baseProps(), categoryId: '' })).toThrow(DomainException);
  });

  it('rejects an out-of-range planning month', () => {
    expect(() => Budget.register({ ...baseProps(), planningMonth: 0 })).toThrow(DomainException);
    expect(() => Budget.register({ ...baseProps(), planningMonth: 13 })).toThrow(DomainException);
  });

  it('rejects an invalid planning year', () => {
    expect(() => Budget.register({ ...baseProps(), planningYear: 0 })).toThrow(DomainException);
  });

  it('updates the limit through updateLimit and bumps updatedAt', () => {
    const budget = Budget.register(baseProps());
    const originalUpdatedAt = budget.updatedAt;

    budget.updateLimit(60000);

    expect(budget.limitAmount.value).toBe(60000);
    expect(budget.updatedAt.getTime()).toBeGreaterThanOrEqual(originalUpdatedAt.getTime());
  });

  it('rejects updating to a zero or negative limit', () => {
    const budget = Budget.register(baseProps());

    expect(() => budget.updateLimit(0)).toThrow(DomainException);
    expect(() => budget.updateLimit(-1)).toThrow(DomainException);
  });
});
