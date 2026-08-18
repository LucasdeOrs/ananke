export type BudgetStatus = 'within_limit' | 'exceeded';

export interface BudgetConsumption {
  limitAmount: number;
  consumedAmount: number;
  remainingAmount: number;
  // Percentage: 0-100 while within the limit, above 100 once exceeded.
  utilization: number;
  status: BudgetStatus;
}

// Pure calculation — no persistence, no I/O (docs/Domain-model.md: "Budget
// consumption is calculated. Budget consumption is never manually edited.").
export function calculateBudgetConsumption(limitAmount: number, consumedAmount: number): BudgetConsumption {
  const remainingAmount = limitAmount - consumedAmount;
  const utilization = round2((consumedAmount / limitAmount) * 100);
  const status: BudgetStatus = consumedAmount > limitAmount ? 'exceeded' : 'within_limit';

  return { limitAmount, consumedAmount, remainingAmount, utilization, status };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
