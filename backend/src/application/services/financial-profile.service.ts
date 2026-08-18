import { Inject, Injectable } from '@nestjs/common';
import { FinancialProfile } from '../../domain/financial-profile/financial-profile.entity';
import { FinancialProfileRepository } from '../../domain/financial-profile/financial-profile.repository';
import { DomainException } from '../../domain/shared/domain-exception';
import { FINANCIAL_PROFILE_REPOSITORY } from '../../infrastructure/persistence/tokens';
import { UpdateProfileRequest } from '../contracts/profile.contracts';

// Financial Core (Decision Engine) for the user's financial configuration.
// There is no "create" here — the profile is provisioned in prisma/seed.ts
// alongside the single user, since it is a mandatory 1:1 relationship.
@Injectable()
export class FinancialProfileService {
  constructor(
    @Inject(FINANCIAL_PROFILE_REPOSITORY) private readonly profiles: FinancialProfileRepository,
  ) {}

  async get(userId: string): Promise<FinancialProfile> {
    return this.getOrThrow(userId);
  }

  async update(userId: string, request: UpdateProfileRequest): Promise<FinancialProfile> {
    const profile = await this.getOrThrow(userId);

    if (request.monthlyIncome !== undefined) {
      profile.updateMonthlyIncome(request.monthlyIncome);
    }
    if (request.investmentGoal !== undefined) {
      profile.updateInvestmentGoal(request.investmentGoal);
    }
    if (request.currency !== undefined) {
      profile.updateCurrency(request.currency);
    }
    if (request.timezone !== undefined) {
      profile.updateTimezone(request.timezone);
    }

    return this.profiles.update(profile);
  }

  private async getOrThrow(userId: string): Promise<FinancialProfile> {
    const profile = await this.profiles.findByUserId(userId);
    if (!profile) {
      throw new DomainException({
        code: 'FINANCIAL_PROFILE_NOT_FOUND',
        message: 'Financial profile not found for this user.',
      });
    }
    return profile;
  }
}
