import { Category } from '../../domain/category/category.entity';
import { CategoryCorrection } from '../../domain/category/category-correction.entity';
import { CategoryCorrectionRepository } from '../../domain/category/category-correction.repository';
import { CategoryRepository } from '../../domain/category/category.repository';
import { DomainException } from '../../domain/shared/domain-exception';
import { Expense } from '../../domain/expense/expense.entity';
import {
  ExpenseAmountFilter,
  ExpenseListFilter,
  ExpenseListResult,
  ExpenseRepository,
} from '../../domain/expense/expense.repository';
import { ExpenseService } from './expense.service';
import { RecurringExpense } from '../../domain/recurring-expense/recurring-expense.entity';
import { RecurringExpenseRepository } from '../../domain/recurring-expense/recurring-expense.repository';
import { CategoryCorrectionService } from './category-correction.service';
import { RecurringExpenseMaterializationService } from './recurring-expense-materialization.service';

class InMemoryExpenseRepository implements ExpenseRepository {
  readonly items = new Map<string, Expense>();

  async save(expense: Expense): Promise<Expense> {
    this.items.set(expense.id, expense);
    return expense;
  }

  async update(expense: Expense): Promise<Expense> {
    this.items.set(expense.id, expense);
    return expense;
  }

  async findById(id: string, userId: string): Promise<Expense | null> {
    const expense = this.items.get(id);
    if (!expense || expense.userId !== userId || expense.isDeleted) {
      return null;
    }
    return expense;
  }

  async list(userId: string, _filter: ExpenseListFilter): Promise<ExpenseListResult> {
    const items = [...this.items.values()].filter((e) => e.userId === userId && !e.isDeleted);
    return { items, total: items.length };
  }

  async sumActiveAmount(userId: string, filter: ExpenseAmountFilter): Promise<number> {
    return [...this.items.values()]
      .filter(
        (e) =>
          e.userId === userId &&
          !e.isDeleted &&
          e.categoryId === filter.categoryId &&
          e.occurredAt.getUTCMonth() + 1 === filter.month &&
          e.occurredAt.getUTCFullYear() === filter.year,
      )
      .reduce((sum, e) => sum + e.amount.value, 0);
  }

  async sumActiveAmountForPeriod(userId: string, month: number, year: number): Promise<number> {
    return [...this.items.values()]
      .filter(
        (e) =>
          e.userId === userId &&
          !e.isDeleted &&
          e.occurredAt.getUTCMonth() + 1 === month &&
          e.occurredAt.getUTCFullYear() === year,
      )
      .reduce((sum, e) => sum + e.amount.value, 0);
  }

  async sumActiveAmountsByCategories(
    userId: string,
    categoryIds: string[],
    month: number,
    year: number,
  ): Promise<Record<string, number>> {
    const sums: Record<string, number> = {};
    for (const categoryId of categoryIds) {
      sums[categoryId] = await this.sumActiveAmount(userId, { categoryId, month, year });
    }
    return sums;
  }

  async findMaterializedRecurringExpenseIds(): Promise<Set<string>> {
    return new Set();
  }

  async createManyMaterialized(): Promise<void> {}

  async sumActiveAmountForDateRange(userId: string, start: Date, end: Date): Promise<number> {
    return [...this.items.values()]
      .filter(
        (e) =>
          e.userId === userId &&
          !e.isDeleted &&
          e.occurredAt.getTime() >= start.getTime() &&
          e.occurredAt.getTime() < end.getTime(),
      )
      .reduce((sum, e) => sum + e.amount.value, 0);
  }

  async sumActiveAmountsByCategoriesForDateRange(
    userId: string,
    categoryIds: string[],
    start: Date,
    end: Date,
  ): Promise<Record<string, number>> {
    const sums: Record<string, number> = {};
    for (const categoryId of categoryIds) {
      sums[categoryId] = [...this.items.values()]
        .filter(
          (e) =>
            e.userId === userId &&
            !e.isDeleted &&
            e.categoryId === categoryId &&
            e.occurredAt.getTime() >= start.getTime() &&
            e.occurredAt.getTime() < end.getTime(),
        )
        .reduce((sum, e) => sum + e.amount.value, 0);
    }
    return sums;
  }

  async countActiveByMerchantAndCategory(userId: string, merchant: string): Promise<Record<string, number>> {
    const counts: Record<string, number> = {};
    for (const e of this.items.values()) {
      if (
        e.userId === userId &&
        !e.isDeleted &&
        (e.merchant ?? '').toLowerCase() === merchant.toLowerCase()
      ) {
        counts[e.categoryId] = (counts[e.categoryId] ?? 0) + 1;
      }
    }
    return counts;
  }
}

class InMemoryCategoryCorrectionRepository implements CategoryCorrectionRepository {
  readonly items: CategoryCorrection[] = [];

  async create(correction: CategoryCorrection): Promise<CategoryCorrection> {
    this.items.push(correction);
    return correction;
  }

  async countByMerchantAndCategory(userId: string, merchant: string | null): Promise<Record<string, number>> {
    const counts: Record<string, number> = {};
    for (const c of this.items) {
      if (c.userId === userId && (c.merchant ?? '') === (merchant ?? '') && c.toCategoryId) {
        counts[c.toCategoryId] = (counts[c.toCategoryId] ?? 0) + 1;
      }
    }
    return counts;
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

const USER_ID = 'user-1';
const CATEGORY_ID = 'category-1';
const SECOND_CATEGORY_ID = 'category-2';

function buildService() {
  const expenseRepository = new InMemoryExpenseRepository();
  const categoryRepository = new InMemoryCategoryRepository([
    fakeCategory(CATEGORY_ID, USER_ID, 'Transportation'),
    fakeCategory(SECOND_CATEGORY_ID, USER_ID, 'Food'),
  ]);
  const materialization = new RecurringExpenseMaterializationService(new StubRecurringExpenseRepository(), expenseRepository);
  const categoryCorrectionRepository = new InMemoryCategoryCorrectionRepository();
  const categoryCorrections = new CategoryCorrectionService(categoryCorrectionRepository);
  const service = new ExpenseService(expenseRepository, categoryRepository, materialization, categoryCorrections);
  return { service, expenseRepository, categoryRepository, categoryCorrectionRepository };
}

describe('ExpenseService', () => {
  it('registers an expense when the category exists', async () => {
    const { service } = buildService();

    const expense = await service.register(USER_ID, {
      description: 'Uber ride',
      amount: 3200,
      categoryId: CATEGORY_ID,
      occurredAt: '2026-08-01T12:00:00Z',
    });

    expect(expense.id).toBeDefined();
    expect(expense.amount.value).toBe(3200);
  });

  it('throws CATEGORY_NOT_FOUND when the category does not exist', async () => {
    const { service } = buildService();

    await expect(
      service.register(USER_ID, {
        description: 'Uber ride',
        amount: 3200,
        categoryId: 'unknown-category',
        occurredAt: '2026-08-01T12:00:00Z',
      }),
    ).rejects.toMatchObject({ error: { code: 'CATEGORY_NOT_FOUND' } });
  });

  it('throws INVALID_AMOUNT for a zero amount', async () => {
    const { service } = buildService();

    await expect(
      service.register(USER_ID, {
        description: 'Uber ride',
        amount: 0,
        categoryId: CATEGORY_ID,
        occurredAt: '2026-08-01T12:00:00Z',
      }),
    ).rejects.toMatchObject({ error: { code: 'INVALID_AMOUNT' } });
  });

  it('updates an existing expense', async () => {
    const { service } = buildService();
    const expense = await service.register(USER_ID, {
      description: 'Uber ride',
      amount: 3200,
      categoryId: CATEGORY_ID,
      occurredAt: '2026-08-01T12:00:00Z',
    });

    const updated = await service.update(USER_ID, expense.id, { amount: 4500, description: 'Uber to airport' });

    expect(updated.amount.value).toBe(4500);
    expect(updated.description).toBe('Uber to airport');
  });

  it('throws EXPENSE_NOT_FOUND when updating a non-existent expense', async () => {
    const { service } = buildService();

    await expect(service.update(USER_ID, 'missing-id', { amount: 100 })).rejects.toMatchObject({
      error: { code: 'EXPENSE_NOT_FOUND' },
    });
  });

  it('soft-deletes an expense so it no longer appears in queries', async () => {
    const { service } = buildService();
    const expense = await service.register(USER_ID, {
      description: 'Uber ride',
      amount: 3200,
      categoryId: CATEGORY_ID,
      occurredAt: '2026-08-01T12:00:00Z',
    });

    await service.softDelete(USER_ID, expense.id);

    await expect(service.update(USER_ID, expense.id, { amount: 100 })).rejects.toMatchObject({
      error: { code: 'EXPENSE_NOT_FOUND' },
    });
    const { items } = await service.list(USER_ID, {});
    expect(items).toHaveLength(0);
  });

  it('rejects registering an expense without a category', async () => {
    const { service } = buildService();

    await expect(
      service.register(USER_ID, {
        description: 'Uber ride',
        amount: 3200,
        categoryId: '',
        occurredAt: '2026-08-01T12:00:00Z',
      }),
    ).rejects.toBeInstanceOf(DomainException);
  });

  describe('category corrections', () => {
    it('records a correction when categoryId actually changes on update', async () => {
      const { service, categoryCorrectionRepository } = buildService();
      const expense = await service.register(USER_ID, {
        description: 'Uber ride',
        amount: 3200,
        categoryId: CATEGORY_ID,
        merchant: 'Uber',
        occurredAt: '2026-08-01T12:00:00Z',
      });

      await service.update(USER_ID, expense.id, { categoryId: SECOND_CATEGORY_ID });

      expect(categoryCorrectionRepository.items).toHaveLength(1);
      expect(categoryCorrectionRepository.items[0]).toMatchObject({
        userId: USER_ID,
        merchant: 'Uber',
        fromCategoryId: CATEGORY_ID,
        toCategoryId: SECOND_CATEGORY_ID,
      });
    });

    it('does not record a correction when categoryId is omitted from the patch', async () => {
      const { service, categoryCorrectionRepository } = buildService();
      const expense = await service.register(USER_ID, {
        description: 'Uber ride',
        amount: 3200,
        categoryId: CATEGORY_ID,
        occurredAt: '2026-08-01T12:00:00Z',
      });

      await service.update(USER_ID, expense.id, { amount: 4500 });

      expect(categoryCorrectionRepository.items).toHaveLength(0);
    });

    it('does not record a correction when the patch sets categoryId to its current value', async () => {
      const { service, categoryCorrectionRepository } = buildService();
      const expense = await service.register(USER_ID, {
        description: 'Uber ride',
        amount: 3200,
        categoryId: CATEGORY_ID,
        occurredAt: '2026-08-01T12:00:00Z',
      });

      await service.update(USER_ID, expense.id, { categoryId: CATEGORY_ID });

      expect(categoryCorrectionRepository.items).toHaveLength(0);
    });

    it('never records a correction on register()', async () => {
      const { service, categoryCorrectionRepository } = buildService();

      await service.register(USER_ID, {
        description: 'Uber ride',
        amount: 3200,
        categoryId: CATEGORY_ID,
        occurredAt: '2026-08-01T12:00:00Z',
      });

      expect(categoryCorrectionRepository.items).toHaveLength(0);
    });
  });
});
