// Pure calculation — no persistence, no I/O. Extrapolates month-to-date
// spending to an end-of-month estimate, so a spending-pace warning can fire
// while the user is still *trending* toward missing the investment goal —
// something `Projection.projectedInvestment` (a static today-only snapshot)
// cannot detect on its own.
export interface SpendingPaceInput {
  totalSpent: number;
  monthlyIncome: number;
  daysElapsed: number;
  daysInMonth: number;
}

export interface SpendingPaceResult {
  extrapolatedSpent: number;
  extrapolatedInvestment: number;
}

export function calculateSpendingPace(input: SpendingPaceInput): SpendingPaceResult {
  const dailyBurnRate = input.totalSpent / input.daysElapsed;
  const extrapolatedSpent = dailyBurnRate * input.daysInMonth;
  const extrapolatedInvestment = Math.max(0, input.monthlyIncome - extrapolatedSpent);

  return { extrapolatedSpent, extrapolatedInvestment };
}
