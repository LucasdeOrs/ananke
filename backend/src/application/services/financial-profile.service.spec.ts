import { FinancialProfile } from '../../domain/financial-profile/financial-profile.entity';
import { FinancialProfileRepository } from '../../domain/financial-profile/financial-profile.repository';
import { FinancialProfileService } from './financial-profile.service';

const USER_ID = 'user-1';

class InMemoryFinancialProfileRepository implements FinancialProfileRepository {
  private profile: FinancialProfile | null;

  constructor(profile: FinancialProfile | null) {
    this.profile = profile;
  }

  async findByUserId(userId: string): Promise<FinancialProfile | null> {
    return this.profile && this.profile.userId === userId ? this.profile : null;
  }

  async update(profile: FinancialProfile): Promise<FinancialProfile> {
    this.profile = profile;
    return profile;
  }
}

function buildProfile(overrides: Partial<{ monthlyIncome: number; investmentGoal: number; currency: string; timezone: string }> = {}) {
  const now = new Date('2026-08-01T00:00:00Z');
  return FinancialProfile.fromPersistence({
    id: 'profile-1',
    userId: USER_ID,
    monthlyIncome: overrides.monthlyIncome ?? 0,
    investmentGoal: overrides.investmentGoal ?? 0,
    currency: overrides.currency ?? 'BRL',
    timezone: overrides.timezone ?? 'America/Sao_Paulo',
    createdAt: now,
    updatedAt: now,
  });
}

describe('FinancialProfileService', () => {
  it('returns the existing profile for the user', async () => {
    const repository = new InMemoryFinancialProfileRepository(buildProfile());
    const service = new FinancialProfileService(repository);

    const profile = await service.get(USER_ID);

    expect(profile.userId).toBe(USER_ID);
  });

  it('throws FINANCIAL_PROFILE_NOT_FOUND when no profile exists for the user', async () => {
    const repository = new InMemoryFinancialProfileRepository(null);
    const service = new FinancialProfileService(repository);

    await expect(service.get(USER_ID)).rejects.toMatchObject({
      error: { code: 'FINANCIAL_PROFILE_NOT_FOUND' },
    });
  });

  it('updates only the fields provided', async () => {
    const repository = new InMemoryFinancialProfileRepository(buildProfile({ currency: 'BRL', timezone: 'America/Sao_Paulo' }));
    const service = new FinancialProfileService(repository);

    const updated = await service.update(USER_ID, { investmentGoal: 200000 });

    expect(updated.investmentGoal).toBe(200000);
    expect(updated.currency).toBe('BRL');
    expect(updated.timezone).toBe('America/Sao_Paulo');
  });

  it('updates all fields when all are provided', async () => {
    const repository = new InMemoryFinancialProfileRepository(buildProfile());
    const service = new FinancialProfileService(repository);

    const updated = await service.update(USER_ID, {
      monthlyIncome: 800000,
      investmentGoal: 200000,
      currency: 'USD',
      timezone: 'America/New_York',
    });

    expect(updated.monthlyIncome).toBe(800000);
    expect(updated.investmentGoal).toBe(200000);
    expect(updated.currency).toBe('USD');
    expect(updated.timezone).toBe('America/New_York');
  });

  it('rejects a negative monthlyIncome', async () => {
    const repository = new InMemoryFinancialProfileRepository(buildProfile());
    const service = new FinancialProfileService(repository);

    await expect(service.update(USER_ID, { monthlyIncome: -1 })).rejects.toMatchObject({
      error: { code: 'INVALID_AMOUNT' },
    });
  });

  it('throws FINANCIAL_PROFILE_NOT_FOUND when updating a user without a profile', async () => {
    const repository = new InMemoryFinancialProfileRepository(null);
    const service = new FinancialProfileService(repository);

    await expect(service.update(USER_ID, { monthlyIncome: 1000 })).rejects.toMatchObject({
      error: { code: 'FINANCIAL_PROFILE_NOT_FOUND' },
    });
  });
});
