import { BudgetHealthSummary, CategoryAmount, SpendingTrend } from '../../domain/insights/insight.calculator';
import { CategoryBreakdown, MonthlySummary, WeeklySummary } from '../services/insights.service';

// Matches docs/Service-contracts.md "Financial Insights Contract"
// (InsightsResult{topCategories, spendingTrend, budgetHealth,
// recommendations[]}) — recommendations stay out of this interface and
// surface at the top level of the response envelope instead
// (WithRecommendations<T>), same convention as every other endpoint
// (see docs/backend-status.md "recommendations always top-level").

export interface MonthlyInsightsResult {
  period: { month: number; year: number };
  totalSpent: number;
  topCategories: CategoryAmount[];
  spendingTrend: SpendingTrend;
  budgetHealth: BudgetHealthSummary;
}

export interface CategoryBreakdownResult {
  period: { month: number; year: number };
  categories: CategoryAmount[];
}

export interface WeeklyInsightsResult {
  period: { weekStart: string; weekEnd: string };
  totalSpent: number;
  topCategories: CategoryAmount[];
  spendingTrend: {
    currentTotal: number;
    previousTotal: number;
    changeAmount: number;
    changePercent: number | null;
  };
}

export function toMonthlyInsightsResult(summary: MonthlySummary): MonthlyInsightsResult {
  return {
    period: summary.period,
    totalSpent: summary.totalSpent,
    topCategories: summary.topCategories,
    spendingTrend: summary.spendingTrend,
    budgetHealth: summary.budgetHealth,
  };
}

export function toCategoryBreakdownResult(breakdown: CategoryBreakdown): CategoryBreakdownResult {
  return { period: breakdown.period, categories: breakdown.categories };
}

export function toWeeklyInsightsResult(summary: WeeklySummary): WeeklyInsightsResult {
  return summary;
}
