import { BUDGET_WARNING_UTILIZATION_THRESHOLD_PERCENT } from '../recommendation/recommendation-rules';
import { CategoryProjection } from '../planning/projection.calculator';

// Pure calculations — no persistence, no I/O. Financial Insights (Capability
// 5, docs/Service-contracts.md "Financial Insights Contract":
// InsightsResult{topCategories, spendingTrend, budgetHealth,
// recommendations[]}) never stores anything; it's a read-only synthesis over
// data the Expense/Budget/Projection domains already calculate.

export interface CategoryAmount {
  categoryId: string;
  amount: number;
  // 0 when totalAmount is 0 — avoids a NaN from dividing by zero rather than
  // reporting a misleading percentage.
  percentageOfTotal: number;
}

// "Top categories" and the full per-category breakdown are the same
// computation at a different slice — the categories/ endpoint just skips
// the `limit`.
export function calculateCategoryAmounts(
  amountsByCategory: Record<string, number>,
  totalAmount: number,
): CategoryAmount[] {
  return Object.entries(amountsByCategory)
    .map(([categoryId, amount]) => ({
      categoryId,
      amount,
      percentageOfTotal: totalAmount > 0 ? round2((amount / totalAmount) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export interface CategoryTrend {
  categoryId: string;
  currentAmount: number;
  previousAmount: number;
  changeAmount: number;
  // null when there's no previous-period baseline to compare against (a
  // category with 0 spend last period) — a percentage there would be
  // infinite or misleadingly "+100%" for what might be a single small
  // purchase.
  changePercent: number | null;
}

export interface SpendingTrend {
  currentTotal: number;
  previousTotal: number;
  changeAmount: number;
  changePercent: number | null;
  byCategory: CategoryTrend[];
}

export function calculateSpendingTrend(
  currentTotal: number,
  previousTotal: number,
  currentByCategory: Record<string, number>,
  previousByCategory: Record<string, number>,
): SpendingTrend {
  const categoryIds = new Set([...Object.keys(currentByCategory), ...Object.keys(previousByCategory)]);

  const byCategory: CategoryTrend[] = [...categoryIds]
    .map((categoryId) => {
      const currentAmount = currentByCategory[categoryId] ?? 0;
      const previousAmount = previousByCategory[categoryId] ?? 0;
      return {
        categoryId,
        currentAmount,
        previousAmount,
        changeAmount: currentAmount - previousAmount,
        changePercent: previousAmount > 0 ? round2(((currentAmount - previousAmount) / previousAmount) * 100) : null,
      };
    })
    .sort((a, b) => b.changeAmount - a.changeAmount);

  return {
    currentTotal,
    previousTotal,
    changeAmount: currentTotal - previousTotal,
    changePercent: previousTotal > 0 ? round2(((currentTotal - previousTotal) / previousTotal) * 100) : null,
    byCategory,
  };
}

export interface BudgetHealthSummary {
  totalBudgets: number;
  withinLimitCount: number;
  approachingLimitCount: number;
  exceededCount: number;
  totalBudgeted: number;
  totalConsumed: number;
}

// "Approaching" reuses the exact same threshold Recommendation uses for
// BUDGET_WARNING (recommendation-rules.ts) — never a second, drifting
// definition of the same concept.
export function calculateBudgetHealth(categories: CategoryProjection[]): BudgetHealthSummary {
  let withinLimitCount = 0;
  let approachingLimitCount = 0;
  let exceededCount = 0;
  let totalBudgeted = 0;
  let totalConsumed = 0;

  for (const category of categories) {
    totalBudgeted += category.limitAmount;
    totalConsumed += category.consumedAmount;

    if (category.status === 'exceeded') {
      exceededCount++;
    } else if (category.utilization >= BUDGET_WARNING_UTILIZATION_THRESHOLD_PERCENT) {
      approachingLimitCount++;
    } else {
      withinLimitCount++;
    }
  }

  return {
    totalBudgets: categories.length,
    withinLimitCount,
    approachingLimitCount,
    exceededCount,
    totalBudgeted,
    totalConsumed,
  };
}

export interface DateRange {
  // [start, end) — end exclusive, same convention as every month-based
  // repository method.
  start: Date;
  end: Date;
}

// The ISO week (Monday-Sunday) containing `referenceDate` — the only
// non-month-scoped period anywhere in this domain, added for the weekly
// insights view (no budget/goal concept applies at week granularity, so
// this is spending-only, no budgetHealth/recommendations).
export function calculateIsoWeekRange(referenceDate: Date): DateRange {
  const day = referenceDate.getUTCDay(); // 0=Sunday .. 6=Saturday
  const daysSinceMonday = (day + 6) % 7;
  const monday = new Date(
    Date.UTC(referenceDate.getUTCFullYear(), referenceDate.getUTCMonth(), referenceDate.getUTCDate() - daysSinceMonday),
  );
  const nextMonday = new Date(Date.UTC(monday.getUTCFullYear(), monday.getUTCMonth(), monday.getUTCDate() + 7));
  return { start: monday, end: nextMonday };
}

export function calculatePreviousRange(range: DateRange): DateRange {
  const durationMs = range.end.getTime() - range.start.getTime();
  return { start: new Date(range.start.getTime() - durationMs), end: range.start };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
