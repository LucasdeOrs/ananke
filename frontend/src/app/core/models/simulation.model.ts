// Mirrors backend/src/application/contracts/simulation.contracts.ts.
// Simulations are never persisted by the backend, and the frontend must
// never recompute any of these fields — always echo what the API returns.
import { BudgetStatus } from './budget.model';

export interface CreateSimulationRequest {
  amount: number;
  description?: string;
  categoryId?: string;
}

export interface SimulationFinancialState {
  totalSpent: number;
  remainingBalance: number;
  projectedInvestment: number;
  safeSpendingLimit: number;
}

export interface SimulationBudgetImpact {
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

export interface SimulationGoalImpact {
  investmentTarget: number;
  projectedInvestmentBefore: number;
  projectedInvestmentAfter: number;
  goalShortfall: number;
  goalPreserved: boolean;
}

export interface SimulationFinancialImpact {
  balanceChange: number;
  investmentChange: number;
  budgetUtilizationChange: number | null;
}

export interface SimulationResult {
  amount: number;
  description?: string;
  categoryId?: string;
  // Can the balance absorb this purchase — independent from goalPreserved
  // below; a purchase can be affordable while still missing the goal.
  affordable: boolean;
  before: SimulationFinancialState;
  after: SimulationFinancialState;
  projectedBudget: SimulationBudgetImpact | null;
  projectedInvestment: number;
  projectedGoals: SimulationGoalImpact;
  financialImpact: SimulationFinancialImpact;
}
