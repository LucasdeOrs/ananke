// Mirrors backend/src/application/contracts/profile.contracts.ts.
//
// Note: this same "monthly investment target" value is called
// `investmentGoal` here (a user-configured setting) but `investmentTarget`
// on ProjectionResult/SimulationResult (a calculated projection field) — an
// intentional backend naming inconsistency, not a bug. See
// docs/frontend-integration-checklist.md.
export interface FinancialProfile {
  monthlyIncome: number;
  investmentGoal: number;
  currency: string;
  timezone: string;
  updatedAt: string;
}

export interface UpdateFinancialProfileRequest {
  monthlyIncome?: number;
  investmentGoal?: number;
  currency?: string;
  timezone?: string;
}
