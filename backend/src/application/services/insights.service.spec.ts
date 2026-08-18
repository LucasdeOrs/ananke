import { Category } from '../../domain/category/category.entity';
import { CategoryRepository } from '../../domain/category/category.repository';
import { BudgetListFilter, BudgetRepository } from '../../domain/budget/budget.repository';
import { Budget } from '../../domain/budget/budget.entity';
import { ExpenseRepository } from '../../domain/expense/expense.repository';
import { FinancialProfile } from '../../domain/financial-profile/financial-profile.entity';
import { FinancialProfileRepository } from '../../domain/financial-profile/financial-profile.repository';
import { RecurringExpense } from '../../domain/recurring-expense/recurring-expense.entity';
import { RecurringExpenseRepository } from '../../domain/recurring-expense/recurring-expense.repository';
import { InsightsService } from './insights.service';
import { ProjectionService } from './projection.service';
import { RecurringExpenseMaterializationService } from './recurring-expense-materialization.service';

const USER_ID = 'user-1';
const FOOD = 'category-food';
const TRANSPORT = 'category-transport';

function fakeCategory(id: string, name: string): Category {
  return Category.fromPersistence({ id, userId: USER_ID, name, isDefault: false, createdAt: new Date(), updatedAt: new Date() });
}

class StubCategoryRepository implements Pick<CategoryRepository, 'listByUser'> {
  constructor(private readonly categories: Category[]) {}
  async listByUser(): Promise<Category[]> {
    return this.categories;
  }
}

class StubProfileRepository implements FinancialProfileRepository {
  constructor(private readonly profile: FinancialProfile) {}
  async findByUserId(): Promise<FinancialProfile | null> {
    return this.profile;
  }
  async update(profile: FinancialProfile): Promise<FinancialProfile> {
    return profile;
  }
}

class StubBudgetRepository implements Pick<BudgetRepository, 'list'> {
  constructor(private readonly budgets: Budget[]) {}
  async list(userId: string, filter: BudgetListFilter): Promise<Budget[]> {
    return this.budgets.filter((b) => b.planningMonth === filter.month && b.planningYear === filter.year);
  }
}

class StubRecurringExpenseRepository implements RecurringExpenseRepository {
  async findById(): Promise<RecurringExpense | null> {
    return null;
  }
  async listByUser(): Promise<RecurringExpense[]> {
    return [];
  }
  async save(recurringExpense: RecurringExpense): Promise<RecurringExpense> {
    return recurringExpense;
  }
  async update(recurringExpense: RecurringExpense): Promise<RecurringExpense> {
    return recurringExpense;
  }
  async delete(): Promise<void> {}
}

function buildProfile(monthlyIncome: number, investmentGoal: number): FinancialProfile {
  const now = new Date('2026-08-01T00:00:00Z');
  return FinancialProfile.fromPersistence({
    id: 'profile-1',
    userId: USER_ID,
    monthlyIncome,
    investmentGoal,
    currency: 'BRL',
    timezone: 'America/Sao_Paulo',
    createdAt: now,
    updatedAt: now,
  });
}

function buildBudget(categoryId: string, limitAmount: number, month: number, year: number): Budget {
  return Budget.register({ userId: USER_ID, categoryId, planningMonth: month, planningYear: year, limitAmount });
}

interface ExpenseFixture {
  byCategoryByPeriod: Record<string, Record<string, number>>; // "month-year" -> categoryId -> amount
  byDateRange?: Record<string, number>; // "startISO-endISO" -> total, for weekly tests
}

function buildExpenseRepository(fixture: ExpenseFixture) {
  const stub = {
    sumActiveAmountsByCategories: jest.fn(async (_userId: string, categoryIds: string[], month: number, year: number) => {
      const key = `${month}-${year}`;
      const byCategory = fixture.byCategoryByPeriod[key] ?? {};
      const result: Record<string, number> = {};
      for (const id of categoryIds) {
        result[id] = byCategory[id] ?? 0;
      }
      return result;
    }),
    sumActiveAmountForPeriod: jest.fn(async (_userId: string, month: number, year: number) => {
      const key = `${month}-${year}`;
      const byCategory = fixture.byCategoryByPeriod[key] ?? {};
      return Object.values(byCategory).reduce((sum, v) => sum + v, 0);
    }),
    sumActiveAmountForDateRange: jest.fn(async (_userId: string, start: Date, end: Date) => {
      return fixture.byDateRange?.[`${start.toISOString()}-${end.toISOString()}`] ?? 0;
    }),
    sumActiveAmountsByCategoriesForDateRange: jest.fn(async () => ({})),
  };
  return stub as unknown as ExpenseRepository & typeof stub;
}

function buildMaterialization(expenses: ExpenseRepository): RecurringExpenseMaterializationService {
  return new RecurringExpenseMaterializationService(new StubRecurringExpenseRepository(), expenses);
}

describe('InsightsService', () => {
  describe('getMonthlySummary', () => {
    it('composes total spent, top categories, spending trend, and budget health for a period', async () => {
      const expenses = buildExpenseRepository({
        byCategoryByPeriod: {
          '8-2026': { [FOOD]: 30000, [TRANSPORT]: 20000 },
          '7-2026': { [FOOD]: 20000, [TRANSPORT]: 20000 },
        },
      });
      const categories = new StubCategoryRepository([fakeCategory(FOOD, 'Food'), fakeCategory(TRANSPORT, 'Transport')]);
      const profiles = new StubProfileRepository(buildProfile(500000, 100000));
      const budgets = new StubBudgetRepository([buildBudget(FOOD, 40000, 8, 2026)]);
      const materialization = buildMaterialization(expenses);
      const projectionService = new ProjectionService(profiles, budgets as never, expenses, materialization);
      const service = new InsightsService(expenses, categories as never, projectionService);

      const summary = await service.getMonthlySummary(USER_ID, 8, 2026);

      expect(summary.period).toEqual({ month: 8, year: 2026 });
      expect(summary.totalSpent).toBe(50000);
      expect(summary.topCategories[0]).toMatchObject({ categoryId: FOOD, amount: 30000 });
      expect(summary.spendingTrend.currentTotal).toBe(50000);
      expect(summary.spendingTrend.previousTotal).toBe(40000);
      expect(summary.budgetHealth.totalBudgets).toBe(1);
      // Food: 30000 consumed / 40000 limit = 75% — within limit, below the
      // 80% "approaching" threshold.
      expect(summary.budgetHealth.withinLimitCount).toBe(1);
      expect(summary.budgetHealth.approachingLimitCount).toBe(0);
      expect(summary.budgetHealth.exceededCount).toBe(0);
    });

    it('rolls over to December of the previous year when the period is January', async () => {
      const expenses = buildExpenseRepository({
        byCategoryByPeriod: {
          '1-2026': { [FOOD]: 10000 },
          '12-2025': { [FOOD]: 8000 },
        },
      });
      const categories = new StubCategoryRepository([fakeCategory(FOOD, 'Food')]);
      const profiles = new StubProfileRepository(buildProfile(500000, 100000));
      const budgets = new StubBudgetRepository([]);
      const materialization = buildMaterialization(expenses);
      const projectionService = new ProjectionService(profiles, budgets as never, expenses, materialization);
      const service = new InsightsService(expenses, categories as never, projectionService);

      const summary = await service.getMonthlySummary(USER_ID, 1, 2026);

      expect(summary.spendingTrend.previousTotal).toBe(8000);
    });

    it('defaults to the current month/year when not provided', async () => {
      const now = new Date();
      const expenses = buildExpenseRepository({ byCategoryByPeriod: {} });
      const categories = new StubCategoryRepository([]);
      const profiles = new StubProfileRepository(buildProfile(500000, 100000));
      const budgets = new StubBudgetRepository([]);
      const materialization = buildMaterialization(expenses);
      const projectionService = new ProjectionService(profiles, budgets as never, expenses, materialization);
      const service = new InsightsService(expenses, categories as never, projectionService);

      const summary = await service.getMonthlySummary(USER_ID);

      expect(summary.period).toEqual({ month: now.getUTCMonth() + 1, year: now.getUTCFullYear() });
    });
  });

  describe('getCategoryBreakdown', () => {
    it('returns every category sorted by amount, not just budgeted ones', async () => {
      const expenses = buildExpenseRepository({
        byCategoryByPeriod: { '8-2026': { [FOOD]: 10000, [TRANSPORT]: 30000 } },
      });
      const categories = new StubCategoryRepository([fakeCategory(FOOD, 'Food'), fakeCategory(TRANSPORT, 'Transport')]);
      const profiles = new StubProfileRepository(buildProfile(500000, 100000));
      const budgets = new StubBudgetRepository([]);
      const materialization = buildMaterialization(expenses);
      const projectionService = new ProjectionService(profiles, budgets as never, expenses, materialization);
      const service = new InsightsService(expenses, categories as never, projectionService);

      const breakdown = await service.getCategoryBreakdown(USER_ID, 8, 2026);

      expect(breakdown.categories).toEqual([
        { categoryId: TRANSPORT, amount: 30000, percentageOfTotal: 75 },
        { categoryId: FOOD, amount: 10000, percentageOfTotal: 25 },
      ]);
    });
  });

  describe('getWeeklySummary', () => {
    it('computes total spent for the current ISO week', async () => {
      const expenses = buildExpenseRepository({ byCategoryByPeriod: {} });
      (expenses.sumActiveAmountForDateRange as jest.Mock).mockResolvedValueOnce(7500).mockResolvedValueOnce(6000);
      const categories = new StubCategoryRepository([]);
      const profiles = new StubProfileRepository(buildProfile(500000, 100000));
      const budgets = new StubBudgetRepository([]);
      const materialization = buildMaterialization(expenses);
      const projectionService = new ProjectionService(profiles, budgets as never, expenses, materialization);
      const service = new InsightsService(expenses, categories as never, projectionService);

      const summary = await service.getWeeklySummary(USER_ID);

      expect(summary.totalSpent).toBe(7500);
      expect(summary.spendingTrend.previousTotal).toBe(6000);
      expect(summary.period.weekStart).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
  });
});
