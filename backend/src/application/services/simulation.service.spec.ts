import { Budget } from '../../domain/budget/budget.entity';
import { BudgetListFilter, BudgetRepository } from '../../domain/budget/budget.repository';
import { Category } from '../../domain/category/category.entity';
import { CategoryRepository } from '../../domain/category/category.repository';
import { ExpenseAmountFilter, ExpenseRepository } from '../../domain/expense/expense.repository';
import { FinancialProfile } from '../../domain/financial-profile/financial-profile.entity';
import { FinancialProfileRepository } from '../../domain/financial-profile/financial-profile.repository';
import { RecurringExpense } from '../../domain/recurring-expense/recurring-expense.entity';
import { RecurringExpenseRepository } from '../../domain/recurring-expense/recurring-expense.repository';
import { BudgetService } from './budget.service';
import { ProjectionService } from './projection.service';
import { RecurringExpenseMaterializationService } from './recurring-expense-materialization.service';
import { SimulationService } from './simulation.service';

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

const USER_ID = 'user-1';
const CATEGORY_ID = 'category-1';

class StubProfileRepository implements FinancialProfileRepository {
  constructor(private readonly profile: FinancialProfile) {}

  async findByUserId(userId: string): Promise<FinancialProfile | null> {
    return userId === USER_ID ? this.profile : null;
  }

  async update(profile: FinancialProfile): Promise<FinancialProfile> {
    return profile;
  }
}

class StubBudgetRepository implements Pick<BudgetRepository, 'list'> {
  constructor(private readonly budgets: Budget[]) {}

  async list(userId: string, filter: BudgetListFilter): Promise<Budget[]> {
    return this.budgets.filter(
      (b) =>
        b.userId === userId &&
        b.planningMonth === filter.month &&
        b.planningYear === filter.year &&
        (!filter.categoryId || b.categoryId === filter.categoryId),
    );
  }
}

function fakeCategory(id: string, userId: string, name: string): Category {
  return Category.fromPersistence({ id, userId, name, isDefault: false, createdAt: new Date(), updatedAt: new Date() });
}

class StubCategoryRepository implements CategoryRepository {
  constructor(private readonly categories: Category[]) {}

  async findById(id: string, userId: string): Promise<Category | null> {
    return this.categories.find((c) => c.id === id && c.userId === userId) ?? null;
  }

  async findByName(userId: string, name: string): Promise<Category | null> {
    return this.categories.find((c) => c.userId === userId && c.name === name) ?? null;
  }

  async listByUser(userId: string): Promise<Category[]> {
    return this.categories.filter((c) => c.userId === userId);
  }

  async save(category: Category): Promise<Category> {
    this.categories.push(category);
    return category;
  }

  async update(category: Category): Promise<Category> {
    return category;
  }

  async delete(): Promise<void> {}

  async hasActiveExpenses(): Promise<boolean> {
    return false;
  }

  async hasBudgets(): Promise<boolean> {
    return false;
  }
}

class StubExpenseRepository
  implements Pick<ExpenseRepository, 'sumActiveAmount' | 'sumActiveAmountForPeriod' | 'sumActiveAmountsByCategories'>
{
  constructor(
    private readonly perCategoryAmount: number,
    private readonly totalAmount: number,
  ) {}

  async sumActiveAmount(_userId: string, _filter: ExpenseAmountFilter): Promise<number> {
    return this.perCategoryAmount;
  }

  async sumActiveAmountForPeriod(): Promise<number> {
    return this.totalAmount;
  }

  async sumActiveAmountsByCategories(_userId: string, categoryIds: string[]): Promise<Record<string, number>> {
    const sums: Record<string, number> = {};
    for (const categoryId of categoryIds) {
      sums[categoryId] = this.perCategoryAmount;
    }
    return sums;
  }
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

function buildBudget(): Budget {
  const now = new Date();
  return Budget.register({
    userId: USER_ID,
    categoryId: CATEGORY_ID,
    planningMonth: now.getUTCMonth() + 1,
    planningYear: now.getUTCFullYear(),
    limitAmount: 40000,
  });
}

function buildServices(options: {
  monthlyIncome: number;
  investmentGoal: number;
  totalSpent: number;
  categoryConsumed?: number;
  budgets?: Budget[];
  categories?: Category[];
}) {
  const profileRepository = new StubProfileRepository(buildProfile(options.monthlyIncome, options.investmentGoal));
  const budgetRepository = new StubBudgetRepository(options.budgets ?? []) as unknown as BudgetRepository;
  const categoryRepository = new StubCategoryRepository(
    options.categories ?? [fakeCategory(CATEGORY_ID, USER_ID, 'Bills')],
  );
  const expenseRepository = new StubExpenseRepository(
    options.categoryConsumed ?? 0,
    options.totalSpent,
  ) as unknown as ExpenseRepository;

  const materialization = new RecurringExpenseMaterializationService(new StubRecurringExpenseRepository(), expenseRepository);
  const projectionService = new ProjectionService(profileRepository, budgetRepository, expenseRepository, materialization);
  const budgetService = new BudgetService(budgetRepository, categoryRepository, expenseRepository, materialization);

  return new SimulationService(projectionService, budgetService, categoryRepository, expenseRepository, materialization);
}

describe('SimulationService', () => {
  it('simulates a purchase with no category and no budget impact', async () => {
    const service = buildServices({ monthlyIncome: 500000, investmentGoal: 100000, totalSpent: 20000 });

    const { simulation, confidence } = await service.simulate(USER_ID, { amount: 15000 });

    expect(simulation.after.remainingBalance).toBe(465000);
    expect(simulation.affordable).toBe(true);
    expect(simulation.budgetImpact).toBeNull();
    expect(confidence).toBe('medium'); // income configured, no budgets in this scenario
  });

  it('includes budget impact when the category has a budget', async () => {
    const service = buildServices({
      monthlyIncome: 500000,
      investmentGoal: 0,
      totalSpent: 20000,
      categoryConsumed: 20000,
      budgets: [buildBudget()],
    });

    const { simulation, confidence } = await service.simulate(USER_ID, { amount: 25000, categoryId: CATEGORY_ID });

    expect(simulation.budgetImpact).toMatchObject({
      categoryId: CATEGORY_ID,
      limitAmount: 40000,
      consumedBefore: 20000,
      consumedAfter: 45000,
      statusAfter: 'exceeded',
    });
    expect(confidence).toBe('high'); // income configured, a budget exists for the period
  });

  it('leaves budget impact null when the category has no budget configured', async () => {
    const service = buildServices({
      monthlyIncome: 500000,
      investmentGoal: 0,
      totalSpent: 20000,
      categoryConsumed: 5000,
      budgets: [],
    });

    const { simulation } = await service.simulate(USER_ID, { amount: 10000, categoryId: CATEGORY_ID });

    expect(simulation.budgetImpact).toBeNull();
  });

  it('throws CATEGORY_NOT_FOUND for an unknown category', async () => {
    const service = buildServices({ monthlyIncome: 500000, investmentGoal: 0, totalSpent: 0, categories: [] });

    await expect(service.simulate(USER_ID, { amount: 10000, categoryId: 'unknown' })).rejects.toMatchObject({
      error: { code: 'CATEGORY_NOT_FOUND' },
    });
  });

  it('throws INVALID_AMOUNT for a zero amount', async () => {
    const service = buildServices({ monthlyIncome: 500000, investmentGoal: 0, totalSpent: 0 });

    await expect(service.simulate(USER_ID, { amount: 0 })).rejects.toMatchObject({
      error: { code: 'INVALID_AMOUNT' },
    });
  });
});
