// Mirrors backend/src/application/contracts/insights.contracts.ts and
// domain/insights/insight.calculator.ts. Financial Insights (Capability 5)
// is read-only — nothing here is ever created, updated, or deleted from the
// frontend.
import { PlanningPeriod } from './planning.model';

export interface CategoryAmount {
  categoryId: string;
  amount: number;
  percentageOfTotal: number;
}

export interface CategoryTrend {
  categoryId: string;
  currentAmount: number;
  previousAmount: number;
  changeAmount: number;
  changePercent: number | null;
}

export interface SpendingTrend {
  currentTotal: number;
  previousTotal: number;
  changeAmount: number;
  changePercent: number | null;
  byCategory: CategoryTrend[];
}

export interface BudgetHealthSummary {
  totalBudgets: number;
  withinLimitCount: number;
  approachingLimitCount: number;
  exceededCount: number;
  totalBudgeted: number;
  totalConsumed: number;
}

export interface MonthlyInsightsResult {
  period: PlanningPeriod;
  totalSpent: number;
  topCategories: CategoryAmount[];
  spendingTrend: SpendingTrend;
  budgetHealth: BudgetHealthSummary;
}

export interface CategoryBreakdownResult {
  period: PlanningPeriod;
  categories: CategoryAmount[];
}

export interface WeeklyInsightsResult {
  period: { weekStart: string; weekEnd: string };
  totalSpent: number;
  topCategories: CategoryAmount[];
  spendingTrend: Pick<SpendingTrend, 'currentTotal' | 'previousTotal' | 'changeAmount' | 'changePercent'>;
}
