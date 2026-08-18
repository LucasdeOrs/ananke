import { BudgetStatus, calculateBudgetConsumption } from '../budget/budget-consumption.calculator';
import { calculateProjection } from '../planning/projection.calculator';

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
  // FinancialProfile.investmentGoal, i.e. the monthly investment target
  // amount — there is no dedicated Goal entity yet (Goal Management is a
  // future capability). Same substitution already used in Financial Planning.
  investmentTarget: number;
  projectedInvestmentBefore: number;
  projectedInvestmentAfter: number;
  goalShortfall: number;
  // Whether the investment target is still met after the purchase. Deliberately
  // separate from `affordable`: a purchase can be affordable (doesn't overdraw
  // the balance) while still compromising the investment goal.
  goalPreserved: boolean;
}

export interface SimulationFinancialImpact {
  balanceChange: number;
  investmentChange: number;
  budgetUtilizationChange: number | null;
}

// A Simulation is never persisted (docs/Domain-model.md: "Simulation never
// modifies financial data"). This is a pure, in-memory hypothetical result.
export interface Simulation {
  amount: number;
  before: SimulationFinancialState;
  after: SimulationFinancialState;
  // Whether the purchase keeps the remaining balance non-negative. Says
  // nothing about the investment goal — see SimulationGoalImpact.goalPreserved.
  affordable: boolean;
  goalImpact: SimulationGoalImpact;
  budgetImpact: SimulationBudgetImpact | null;
  financialImpact: SimulationFinancialImpact;
}

export interface CategoryImpactInput {
  categoryId: string;
  limitAmount: number;
  consumedBefore: number;
}

export interface CalculateSimulationImpactInput {
  amount: number;
  monthlyIncome: number;
  investmentTarget: number;
  totalSpentBefore: number;
  categoryImpact?: CategoryImpactInput;
}

// Pure calculation — no persistence, no I/O. Reuses the same deterministic
// formulas already validated by Financial Planning (calculateProjection) and
// Budget Management (calculateBudgetConsumption) instead of duplicating them.
export function calculateSimulationImpact(input: CalculateSimulationImpactInput): Simulation {
  const before = deriveState(input.monthlyIncome, input.investmentTarget, input.totalSpentBefore);
  const totalSpentAfter = input.totalSpentBefore + input.amount;
  const after = deriveState(input.monthlyIncome, input.investmentTarget, totalSpentAfter);

  const affordable = after.remainingBalance >= 0;

  const goalImpact: SimulationGoalImpact = {
    investmentTarget: input.investmentTarget,
    projectedInvestmentBefore: before.projectedInvestment,
    projectedInvestmentAfter: after.projectedInvestment,
    goalShortfall: Math.max(0, input.investmentTarget - after.projectedInvestment),
    goalPreserved: after.projectedInvestment >= input.investmentTarget,
  };

  const budgetImpact = input.categoryImpact ? calculateBudgetImpact(input.categoryImpact, input.amount) : null;

  const financialImpact: SimulationFinancialImpact = {
    balanceChange: after.remainingBalance - before.remainingBalance,
    investmentChange: after.projectedInvestment - before.projectedInvestment,
    budgetUtilizationChange: budgetImpact ? round2(budgetImpact.utilizationAfter - budgetImpact.utilizationBefore) : null,
  };

  return { amount: input.amount, before, after, affordable, goalImpact, budgetImpact, financialImpact };
}

function calculateBudgetImpact(categoryImpact: CategoryImpactInput, amount: number): SimulationBudgetImpact {
  const beforeConsumption = calculateBudgetConsumption(categoryImpact.limitAmount, categoryImpact.consumedBefore);
  const afterConsumption = calculateBudgetConsumption(
    categoryImpact.limitAmount,
    categoryImpact.consumedBefore + amount,
  );

  return {
    categoryId: categoryImpact.categoryId,
    limitAmount: categoryImpact.limitAmount,
    consumedBefore: beforeConsumption.consumedAmount,
    consumedAfter: afterConsumption.consumedAmount,
    remainingBefore: beforeConsumption.remainingAmount,
    remainingAfter: afterConsumption.remainingAmount,
    utilizationBefore: beforeConsumption.utilization,
    utilizationAfter: afterConsumption.utilization,
    statusBefore: beforeConsumption.status,
    statusAfter: afterConsumption.status,
    willExceed: beforeConsumption.status !== 'exceeded' && afterConsumption.status === 'exceeded',
  };
}

function deriveState(monthlyIncome: number, investmentTarget: number, totalSpent: number): SimulationFinancialState {
  const projection = calculateProjection({ monthlyIncome, investmentTarget, totalSpent, categoryConsumptions: [] });
  return {
    totalSpent: projection.totalSpent,
    remainingBalance: projection.remainingBalance,
    projectedInvestment: projection.projectedInvestment,
    safeSpendingLimit: projection.safeSpendingLimit,
  };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
