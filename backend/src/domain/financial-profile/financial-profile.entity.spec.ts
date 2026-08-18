import { DomainException } from '../shared/domain-exception';
import { FinancialProfile } from './financial-profile.entity';

function baseProps() {
  const now = new Date('2026-08-01T00:00:00Z');
  return {
    id: 'profile-1',
    userId: 'user-1',
    monthlyIncome: 0,
    investmentGoal: 0,
    currency: 'BRL',
    timezone: 'America/Sao_Paulo',
    createdAt: now,
    updatedAt: now,
  };
}

describe('FinancialProfile', () => {
  it('restores from persistence with zero income/goal as a valid initial state', () => {
    const profile = FinancialProfile.fromPersistence(baseProps());

    expect(profile.monthlyIncome).toBe(0);
    expect(profile.investmentGoal).toBe(0);
  });

  it('updates monthlyIncome through the encapsulated method', () => {
    const profile = FinancialProfile.fromPersistence(baseProps());
    const originalUpdatedAt = profile.updatedAt;

    profile.updateMonthlyIncome(800000);

    expect(profile.monthlyIncome).toBe(800000);
    expect(profile.updatedAt.getTime()).toBeGreaterThanOrEqual(originalUpdatedAt.getTime());
  });

  it('rejects a negative monthlyIncome', () => {
    const profile = FinancialProfile.fromPersistence(baseProps());
    expect(() => profile.updateMonthlyIncome(-1)).toThrow(DomainException);
  });

  it('rejects a non-integer monthlyIncome', () => {
    const profile = FinancialProfile.fromPersistence(baseProps());
    expect(() => profile.updateMonthlyIncome(100.5)).toThrow(DomainException);
  });

  it('updates investmentGoal (the monthly investment target amount) through the encapsulated method', () => {
    const profile = FinancialProfile.fromPersistence(baseProps());

    profile.updateInvestmentGoal(200000);

    expect(profile.investmentGoal).toBe(200000);
  });

  it('rejects a negative investmentGoal', () => {
    const profile = FinancialProfile.fromPersistence(baseProps());
    expect(() => profile.updateInvestmentGoal(-1)).toThrow(DomainException);
  });

  it('updates currency when given a valid non-empty string', () => {
    const profile = FinancialProfile.fromPersistence(baseProps());

    profile.updateCurrency('USD');

    expect(profile.currency).toBe('USD');
  });

  it('rejects an empty currency', () => {
    const profile = FinancialProfile.fromPersistence(baseProps());
    expect(() => profile.updateCurrency('   ')).toThrow(DomainException);
  });

  it('rejects a currency longer than the column width', () => {
    const profile = FinancialProfile.fromPersistence(baseProps());
    expect(() => profile.updateCurrency('X'.repeat(11))).toThrow(DomainException);
  });

  it('updates timezone when given a valid non-empty string', () => {
    const profile = FinancialProfile.fromPersistence(baseProps());

    profile.updateTimezone('America/New_York');

    expect(profile.timezone).toBe('America/New_York');
  });

  it('rejects an empty timezone', () => {
    const profile = FinancialProfile.fromPersistence(baseProps());
    expect(() => profile.updateTimezone('')).toThrow(DomainException);
  });
});
