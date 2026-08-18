import { Budget } from '../../domain/budget/budget.entity';
import { BudgetListFilter, BudgetRepository } from '../../domain/budget/budget.repository';
import { Category } from '../../domain/category/category.entity';
import { CategoryRepository } from '../../domain/category/category.repository';
import { ExpenseAmountFilter, ExpenseRepository } from '../../domain/expense/expense.repository';
import { RecurringExpense } from '../../domain/recurring-expense/recurring-expense.entity';
import { RecurringExpenseRepository } from '../../domain/recurring-expense/recurring-expense.repository';
import { BudgetService } from './budget.service';
import { RecurringExpenseMaterializationService } from './recurring-expense-materialization.service';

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

class InMemoryBudgetRepository implements BudgetRepository {
  readonly items = new Map<string, Budget>();

  async save(budget: Budget): Promise<Budget> {
    this.items.set(budget.id, budget);
    return budget;
  }

  async update(budget: Budget): Promise<Budget> {
    this.items.set(budget.id, budget);
    return budget;
  }

  async findById(id: string, userId: string): Promise<Budget | null> {
    const budget = this.items.get(id);
    return budget && budget.userId === userId ? budget : null;
  }

  async findByCategoryAndPeriod(userId: string, categoryId: string, month: number, year: number): Promise<Budget | null> {
    return (
      [...this.items.values()].find(
        (b) => b.userId === userId && b.categoryId === categoryId && b.planningMonth === month && b.planningYear === year,
      ) ?? null
    );
  }

  async list(userId: string, filter: BudgetListFilter): Promise<Budget[]> {
    return [...this.items.values()].filter(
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

class InMemoryCategoryRepository implements CategoryRepository {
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
  implements Pick<ExpenseRepository, 'sumActiveAmount' | 'sumActiveAmountsByCategories'>
{
  constructor(
    private readonly amount: number,
    private readonly amountsByCategory: Record<string, number> = {},
  ) {}

  async sumActiveAmount(_userId: string, _filter: ExpenseAmountFilter): Promise<number> {
    return this.amount;
  }

  async sumActiveAmountsByCategories(_userId: string, categoryIds: string[]): Promise<Record<string, number>> {
    const sums: Record<string, number> = {};
    for (const categoryId of categoryIds) {
      sums[categoryId] = this.amountsByCategory[categoryId] ?? 0;
    }
    return sums;
  }
}

const USER_ID = 'user-1';
const CATEGORY_ID = 'category-1';

function buildService(consumedAmount = 0, categories: Category[] = [fakeCategory(CATEGORY_ID, USER_ID, 'Transportation')], amountsByCategory: Record<string, number> = {}) {
  const budgetRepository = new InMemoryBudgetRepository();
  const categoryRepository = new InMemoryCategoryRepository(categories);
  const expenseRepository = new StubExpenseRepository(consumedAmount, amountsByCategory) as unknown as ExpenseRepository;
  const materialization = new RecurringExpenseMaterializationService(new StubRecurringExpenseRepository(), expenseRepository);
  const service = new BudgetService(budgetRepository, categoryRepository, expenseRepository, materialization);
  return { service, budgetRepository };
}

describe('BudgetService', () => {
  it('creates a budget for an existing category', async () => {
    const { service } = buildService();

    const budget = await service.create(USER_ID, {
      categoryId: CATEGORY_ID,
      limitAmount: 45000,
      planningMonth: 8,
      planningYear: 2026,
    });

    expect(budget.id).toBeDefined();
    expect(budget.limitAmount.value).toBe(45000);
  });

  it('throws CATEGORY_NOT_FOUND when creating a budget for an unknown category', async () => {
    const { service } = buildService();

    await expect(
      service.create(USER_ID, { categoryId: 'unknown', limitAmount: 45000, planningMonth: 8, planningYear: 2026 }),
    ).rejects.toMatchObject({ error: { code: 'CATEGORY_NOT_FOUND' } });
  });

  it('throws BUDGET_ALREADY_EXISTS for a duplicate category/period', async () => {
    const { service } = buildService();
    await service.create(USER_ID, { categoryId: CATEGORY_ID, limitAmount: 45000, planningMonth: 8, planningYear: 2026 });

    await expect(
      service.create(USER_ID, { categoryId: CATEGORY_ID, limitAmount: 10000, planningMonth: 8, planningYear: 2026 }),
    ).rejects.toMatchObject({ error: { code: 'BUDGET_ALREADY_EXISTS' } });
  });

  it('defaults to the current month/year when not provided', async () => {
    const { service } = buildService();
    const now = new Date();

    const budget = await service.create(USER_ID, { categoryId: CATEGORY_ID, limitAmount: 45000 });

    expect(budget.planningMonth).toBe(now.getUTCMonth() + 1);
    expect(budget.planningYear).toBe(now.getUTCFullYear());
  });

  it('updates the limit of an existing budget', async () => {
    const { service } = buildService();
    const budget = await service.create(USER_ID, {
      categoryId: CATEGORY_ID,
      limitAmount: 45000,
      planningMonth: 8,
      planningYear: 2026,
    });

    const updated = await service.updateLimit(USER_ID, budget.id, 60000);

    expect(updated.limitAmount.value).toBe(60000);
  });

  it('throws BUDGET_NOT_FOUND when updating a non-existent budget', async () => {
    const { service } = buildService();

    await expect(service.updateLimit(USER_ID, 'missing-id', 1000)).rejects.toMatchObject({
      error: { code: 'BUDGET_NOT_FOUND' },
    });
  });

  it('calculates consumption from active expenses, never from a stored value', async () => {
    const { service } = buildService(20000);
    const budget = await service.create(USER_ID, {
      categoryId: CATEGORY_ID,
      limitAmount: 45000,
      planningMonth: 8,
      planningYear: 2026,
    });

    const consumption = await service.calculateConsumption(USER_ID, budget);

    expect(consumption.consumedAmount).toBe(20000);
    expect(consumption.remainingAmount).toBe(25000);
    expect(consumption.status).toBe('within_limit');
  });

  it('reports exceeded status when consumption surpasses the limit', async () => {
    const { service } = buildService(60000);
    const budget = await service.create(USER_ID, {
      categoryId: CATEGORY_ID,
      limitAmount: 45000,
      planningMonth: 8,
      planningYear: 2026,
    });

    const consumption = await service.calculateConsumption(USER_ID, budget);

    expect(consumption.status).toBe('exceeded');
    expect(consumption.utilization).toBeGreaterThan(100);
  });

  describe('calculateConsumptionBatch', () => {
    const OTHER_CATEGORY_ID = 'category-2';

    it('returns an empty map for an empty budget list without querying the repository', async () => {
      const { service } = buildService();

      const result = await service.calculateConsumptionBatch(USER_ID, []);

      expect(result.size).toBe(0);
    });

    it('computes consumption for multiple categories from a single batched lookup', async () => {
      const { service } = buildService(0, [
        fakeCategory(CATEGORY_ID, USER_ID, 'Transportation'),
        fakeCategory(OTHER_CATEGORY_ID, USER_ID, 'Food'),
      ], { [CATEGORY_ID]: 20000, [OTHER_CATEGORY_ID]: 5000 });

      const budgetA = await service.create(USER_ID, { categoryId: CATEGORY_ID, limitAmount: 45000, planningMonth: 8, planningYear: 2026 });
      const budgetB = await service.create(USER_ID, { categoryId: OTHER_CATEGORY_ID, limitAmount: 10000, planningMonth: 8, planningYear: 2026 });

      const result = await service.calculateConsumptionBatch(USER_ID, [budgetA, budgetB]);

      expect(result.get(budgetA.id)).toMatchObject({ consumedAmount: 20000, remainingAmount: 25000, status: 'within_limit' });
      expect(result.get(budgetB.id)).toMatchObject({ consumedAmount: 5000, remainingAmount: 5000, status: 'within_limit' });
    });

    it('treats a budgeted category with no matching expenses as zero consumption', async () => {
      const { service } = buildService(0, undefined, {});
      const budget = await service.create(USER_ID, { categoryId: CATEGORY_ID, limitAmount: 45000, planningMonth: 8, planningYear: 2026 });

      const result = await service.calculateConsumptionBatch(USER_ID, [budget]);

      expect(result.get(budget.id)).toMatchObject({ consumedAmount: 0, remainingAmount: 45000, status: 'within_limit' });
    });
  });
});
