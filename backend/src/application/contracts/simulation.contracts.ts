import { BudgetStatus } from '../../domain/budget/budget-consumption.calculator';

// Matches docs/Service-contracts.md "Purchase Simulation Contract".
// `category` from the doc is `categoryId` here, consistent with the rest of
// the codebase. There is no period override — a simulation always runs
// against the current planning period in this phase.
export interface SimulationRequest {
  amount: number;
  description?: string;
  categoryId?: string;
}

export interface SimulationFinancialStateView {
  totalSpent: number;
  remainingBalance: number;
  projectedInvestment: number;
  safeSpendingLimit: number;
}

export interface SimulationBudgetImpactView {
  categoryId: string;
  limitAmount: number;
  consumedBefore: number;
  consumedAfter: number;
  remainingBefore: number;
  remainingAfter: number;
  utilizationBefore: number;
  utilizationAfter: number;
  statusBefore: BudgetStatus;
  statusAfter: BudgetStatus;
  willExceed: boolean;
}

export interface SimulationGoalImpactView {
  investmentTarget: number;
  projectedInvestmentBefore: number;
  projectedInvestmentAfter: number;
  goalShortfall: number;
  goalPreserved: boolean;
}

export interface SimulationFinancialImpactView {
  balanceChange: number;
  investmentChange: number;
  budgetUtilizationChange: number | null;
}

// SimulationResult mirrors docs/Service-contracts.md field names
// (projectedBudget, projectedInvestment, projectedGoals, financialImpact),
// extended with before/after snapshots and an explicit `affordable` flag —
// approved to return the full breakdown rather than the reduced example
// shown in docs/API-specification.md, so a future AI Layer can explain the
// decision without recomputing anything.
export interface SimulationResult {
  amount: number;
  description?: string;
  categoryId?: string;
  affordable: boolean;
  before: SimulationFinancialStateView;
  after: SimulationFinancialStateView;
  projectedBudget: SimulationBudgetImpactView | null;
  projectedInvestment: number;
  projectedGoals: SimulationGoalImpactView;
  financialImpact: SimulationFinancialImpactView;
}
