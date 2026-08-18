import { Injectable } from '@nestjs/common';
import { FinancialProfile } from '../../domain/financial-profile/financial-profile.entity';
import { FinancialProfileService } from '../services/financial-profile.service';
import { ProfileView, UpdateProfileRequest } from '../contracts/profile.contracts';

// Orchestration only — surface for the future AI Layer. Scoped in this
// iteration to the financial profile fields (income, investment goal,
// currency, timezone). Categories/Budgets/Recurring Expenses configuration
// belong to their own capabilities.
@Injectable()
export class UserConfigurationCapability {
  constructor(private readonly profileService: FinancialProfileService) {}

  async getProfile(userId: string): Promise<ProfileView> {
    const profile = await this.profileService.get(userId);
    return toView(profile);
  }

  async updateProfile(userId: string, request: UpdateProfileRequest): Promise<ProfileView> {
    const profile = await this.profileService.update(userId, request);
    return toView(profile);
  }
}

function toView(profile: FinancialProfile): ProfileView {
  return {
    monthlyIncome: profile.monthlyIncome,
    investmentGoal: profile.investmentGoal,
    currency: profile.currency,
    timezone: profile.timezone,
    updatedAt: profile.updatedAt.toISOString(),
  };
}
