import { DomainException } from '../shared/domain-exception';
import { Goal } from './goal.entity';

function baseProps() {
  return {
    userId: 'user-1',
    type: 'vacation',
    targetAmount: 200000,
    planningMonth: 8,
    planningYear: 2026,
  };
}

describe('Goal', () => {
  it('registers a valid goal', () => {
    const goal = Goal.register(baseProps());

    expect(goal.id).toBeDefined();
    expect(goal.type).toBe('vacation');
    expect(goal.targetAmount.value).toBe(200000);
    expect(goal.planningMonth).toBe(8);
    expect(goal.planningYear).toBe(2026);
  });

  it('trims the type on register', () => {
    const goal = Goal.register({ ...baseProps(), type: '  vacation  ' });
    expect(goal.type).toBe('vacation');
  });

  it('rejects an empty or whitespace-only type', () => {
    expect(() => Goal.register({ ...baseProps(), type: '' })).toThrow(DomainException);
    expect(() => Goal.register({ ...baseProps(), type: '   ' })).toThrow(DomainException);
  });

  it('rejects a type longer than 50 characters', () => {
    expect(() => Goal.register({ ...baseProps(), type: 'a'.repeat(51) })).toThrow(DomainException);
  });

  it('rejects a zero or negative targetAmount', () => {
    expect(() => Goal.register({ ...baseProps(), targetAmount: 0 })).toThrow(DomainException);
    expect(() => Goal.register({ ...baseProps(), targetAmount: -100 })).toThrow(DomainException);
  });

  it('rejects a non-integer targetAmount', () => {
    expect(() => Goal.register({ ...baseProps(), targetAmount: 450.5 })).toThrow(DomainException);
  });

  it('rejects an out-of-range planning month', () => {
    expect(() => Goal.register({ ...baseProps(), planningMonth: 0 })).toThrow(DomainException);
    expect(() => Goal.register({ ...baseProps(), planningMonth: 13 })).toThrow(DomainException);
  });

  it('rejects an invalid planning year', () => {
    expect(() => Goal.register({ ...baseProps(), planningYear: 0 })).toThrow(DomainException);
  });

  it('updates the target amount through updateTargetAmount and bumps updatedAt', () => {
    const goal = Goal.register(baseProps());
    const originalUpdatedAt = goal.updatedAt;

    goal.updateTargetAmount(300000);

    expect(goal.targetAmount.value).toBe(300000);
    expect(goal.updatedAt.getTime()).toBeGreaterThanOrEqual(originalUpdatedAt.getTime());
  });

  it('rejects updating to a zero or negative target amount', () => {
    const goal = Goal.register(baseProps());

    expect(() => goal.updateTargetAmount(0)).toThrow(DomainException);
    expect(() => goal.updateTargetAmount(-1)).toThrow(DomainException);
  });
});
