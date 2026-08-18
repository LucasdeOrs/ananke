import { Inject, Injectable } from '@nestjs/common';
import { CategoryRepository } from '../../domain/category/category.repository';
import { ExpenseRepository } from '../../domain/expense/expense.repository';
import {
  BudgetHealthSummary,
  CategoryAmount,
  SpendingTrend,
  calculateBudgetHealth,
  calculateCategoryAmounts,
  calculateIsoWeekRange,
  calculatePreviousRange,
  calculateSpendingTrend,
} from '../../domain/insights/insight.calculator';
import { Projection } from '../../domain/planning/projection.calculator';
import { CATEGORY_REPOSITORY, EXPENSE_REPOSITORY } from '../../infrastructure/persistence/tokens';
import { ProjectionService } from './projection.service';

export interface MonthlySummary {
  period: { month: number; year: number };
  totalSpent: number;
  topCategories: CategoryAmount[];
  spendingTrend: SpendingTrend;
  budgetHealth: BudgetHealthSummary;
  projection: Projection;
}

export interface CategoryBreakdown {
  period: { month: number; year: number };
  categories: CategoryAmount[];
}

export interface WeeklySummary {
  period: { weekStart: string; weekEnd: string };
  totalSpent: number;
  topCategories: CategoryAmount[];
  spendingTrend: Pick<SpendingTrend, 'currentTotal' | 'previousTotal' | 'changeAmount' | 'changePercent'>;
}

const TOP_CATEGORIES_LIMIT = 5;

// Financial Core (Decision Engine) for Financial Insights (Capability 5).
// Read-only synthesis — never persists anything, matches Recommendation's
// "generated, never stored" treatment. Reuses ProjectionService for
// everything budget/goal-related instead of re-deriving it, and only adds
// the one aggregation Projection doesn't already do: totals across ALL
// categories (including ones with no budget configured), needed for
// "where am I spending the most" to be complete.
@Injectable()
export class InsightsService {
  constructor(
    @Inject(EXPENSE_REPOSITORY) private readonly expenses: ExpenseRepository,
    @Inject(CATEGORY_REPOSITORY) private readonly categories: CategoryRepository,
    private readonly projectionService: ProjectionService,
  ) {}

  async getMonthlySummary(userId: string, month?: number, year?: number): Promise<MonthlySummary> {
    const { period, projection } = await this.projectionService.project(userId, month, year);
    const previous = resolvePreviousMonth(period.month, period.year);

    const allCategoryIds = (await this.categories.listByUser(userId)).map((c) => c.id);

    const [currentByCategory, previousByCategory, previousTotal] = await Promise.all([
      this.expenses.sumActiveAmountsByCategories(userId, allCategoryIds, period.month, period.year),
      this.expenses.sumActiveAmountsByCategories(userId, allCategoryIds, previous.month, previous.year),
      this.expenses.sumActiveAmountForPeriod(userId, previous.month, previous.year),
    ]);

    const totalSpent = projection.totalSpent;

    return {
      period,
      totalSpent,
      topCategories: calculateCategoryAmounts(currentByCategory, totalSpent).slice(0, TOP_CATEGORIES_LIMIT),
      spendingTrend: calculateSpendingTrend(totalSpent, previousTotal, currentByCategory, previousByCategory),
      budgetHealth: calculateBudgetHealth(projection.categories),
      projection,
    };
  }

  async getCategoryBreakdown(userId: string, month?: number, year?: number): Promise<CategoryBreakdown> {
    const period = resolvePeriod(month, year);
    const allCategoryIds = (await this.categories.listByUser(userId)).map((c) => c.id);

    const [byCategory, totalSpent] = await Promise.all([
      this.expenses.sumActiveAmountsByCategories(userId, allCategoryIds, period.month, period.year),
      this.expenses.sumActiveAmountForPeriod(userId, period.month, period.year),
    ]);

    return { period, categories: calculateCategoryAmounts(byCategory, totalSpent) };
  }

  async getWeeklySummary(userId: string): Promise<WeeklySummary> {
    const currentRange = calculateIsoWeekRange(new Date());
    const previousRange = calculatePreviousRange(currentRange);

    const allCategoryIds = (await this.categories.listByUser(userId)).map((c) => c.id);

    const [currentByCategory, previousByCategory, currentTotal, previousTotal] = await Promise.all([
      this.expenses.sumActiveAmountsByCategoriesForDateRange(userId, allCategoryIds, currentRange.start, currentRange.end),
      this.expenses.sumActiveAmountsByCategoriesForDateRange(userId, allCategoryIds, previousRange.start, previousRange.end),
      this.expenses.sumActiveAmountForDateRange(userId, currentRange.start, currentRange.end),
      this.expenses.sumActiveAmountForDateRange(userId, previousRange.start, previousRange.end),
    ]);

    const trend = calculateSpendingTrend(currentTotal, previousTotal, currentByCategory, previousByCategory);

    return {
      period: { weekStart: toIsoDate(currentRange.start), weekEnd: toIsoDate(lastDayOf(currentRange)) },
      totalSpent: currentTotal,
      topCategories: calculateCategoryAmounts(currentByCategory, currentTotal).slice(0, TOP_CATEGORIES_LIMIT),
      spendingTrend: {
        currentTotal: trend.currentTotal,
        previousTotal: trend.previousTotal,
        changeAmount: trend.changeAmount,
        changePercent: trend.changePercent,
      },
    };
  }
}

function resolvePeriod(month?: number, year?: number): { month: number; year: number } {
  const now = new Date();
  return {
    month: month ?? now.getUTCMonth() + 1,
    year: year ?? now.getUTCFullYear(),
  };
}

function resolvePreviousMonth(month: number, year: number): { month: number; year: number } {
  return month === 1 ? { month: 12, year: year - 1 } : { month: month - 1, year };
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function lastDayOf(range: { start: Date; end: Date }): Date {
  return new Date(range.end.getTime() - 1);
}
