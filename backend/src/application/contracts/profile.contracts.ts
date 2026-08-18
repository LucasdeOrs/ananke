// Matches docs/Service-contracts.md "Configuration Contract" for the fields
// scoped to this iteration (monthly income, investment goal, currency,
// timezone). Categories/Budgets/Recurring Expenses configuration are handled
// by their own capabilities, not this one.
export interface UpdateProfileRequest {
  monthlyIncome?: number;
  investmentGoal?: number;
  currency?: string;
  timezone?: string;
}

export interface ProfileView {
  monthlyIncome: number;
  // The user's monthly investment target amount.
  investmentGoal: number;
  currency: string;
  timezone: string;
  updatedAt: string;
}
