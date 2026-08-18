import { Category } from '../../domain/category/category.entity';
import { CategoryRepository } from '../../domain/category/category.repository';
import { RecurringExpense } from '../../domain/recurring-expense/recurring-expense.entity';
import { RecurringExpenseRepository } from '../../domain/recurring-expense/recurring-expense.repository';
import { RecurringExpenseService } from './recurring-expense.service';

class InMemoryRecurringExpenseRepository implements RecurringExpenseRepository {
  readonly items = new Map<string, RecurringExpense>();

  async findById(id: string, userId: string): Promise<RecurringExpense | null> {
    const item = this.items.get(id);
    return item && item.userId === userId ? item : null;
  }

  async listByUser(userId: string): Promise<RecurringExpense[]> {
    return [...this.items.values()].filter((item) => item.userId === userId);
  }

  async save(recurringExpense: RecurringExpense): Promise<RecurringExpense> {
    this.items.set(recurringExpense.id, recurringExpense);
    return recurringExpense;
  }

  async update(recurringExpense: RecurringExpense): Promise<RecurringExpense> {
    this.items.set(recurringExpense.id, recurringExpense);
    return recurringExpense;
  }

  async delete(id: string, userId: string): Promise<void> {
    const item = this.items.get(id);
    if (item && item.userId === userId) {
      this.items.delete(id);
    }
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

const USER_ID = 'user-1';
const OTHER_USER_ID = 'user-2';
const CATEGORY_ID = 'category-1';

function buildService() {
  const recurringExpenseRepository = new InMemoryRecurringExpenseRepository();
  const categoryRepository = new InMemoryCategoryRepository([
    fakeCategory(CATEGORY_ID, USER_ID, 'Subscriptions'),
    fakeCategory(CATEGORY_ID, OTHER_USER_ID, 'Subscriptions'),
  ]);
  const service = new RecurringExpenseService(recurringExpenseRepository, categoryRepository);
  return { service, recurringExpenseRepository, categoryRepository };
}

function baseRequest() {
  return {
    categoryId: CATEGORY_ID,
    description: 'Netflix',
    amount: 4990,
    frequency: 'monthly',
    startDate: '2026-01-15T00:00:00Z',
  };
}

describe('RecurringExpenseService', () => {
  describe('create', () => {
    it('creates a recurring expense when the category exists', async () => {
      const { service } = buildService();

      const recurringExpense = await service.create(USER_ID, baseRequest());

      expect(recurringExpense.id).toBeDefined();
      expect(recurringExpense.description).toBe('Netflix');
      expect(recurringExpense.userId).toBe(USER_ID);
    });

    it('throws CATEGORY_NOT_FOUND when the category does not exist', async () => {
      const { service } = buildService();

      await expect(service.create(USER_ID, { ...baseRequest(), categoryId: 'unknown' })).rejects.toMatchObject({
        error: { code: 'CATEGORY_NOT_FOUND' },
      });
    });

    it('throws INVALID_FREQUENCY for an unsupported frequency', async () => {
      const { service } = buildService();

      await expect(service.create(USER_ID, { ...baseRequest(), frequency: 'weekly' })).rejects.toMatchObject({
        error: { code: 'INVALID_FREQUENCY' },
      });
    });
  });

  describe('list', () => {
    it('lists only the requesting user\'s recurring expenses', async () => {
      const { service } = buildService();
      await service.create(USER_ID, baseRequest());
      await service.create(OTHER_USER_ID, baseRequest());

      const results = await service.list(USER_ID);

      expect(results).toHaveLength(1);
      expect(results[0].userId).toBe(USER_ID);
    });
  });

  describe('update', () => {
    it('updates the mutable fields of an existing recurring expense', async () => {
      const { service } = buildService();
      const created = await service.create(USER_ID, baseRequest());

      const updated = await service.update(USER_ID, created.id, { description: 'Netflix Premium', amount: 5990 });

      expect(updated.description).toBe('Netflix Premium');
      expect(updated.amount.value).toBe(5990);
      expect(updated.frequency).toBe('monthly'); // unchanged, never accepted here
      expect(updated.startDate).toEqual(created.startDate); // unchanged, never accepted here
    });

    it('throws RECURRING_EXPENSE_NOT_FOUND for a non-existent id', async () => {
      const { service } = buildService();

      await expect(service.update(USER_ID, 'missing-id', { description: 'x' })).rejects.toMatchObject({
        error: { code: 'RECURRING_EXPENSE_NOT_FOUND' },
      });
    });

    it('throws RECURRING_EXPENSE_NOT_FOUND when the item belongs to a different user', async () => {
      const { service } = buildService();
      const created = await service.create(OTHER_USER_ID, baseRequest());

      await expect(service.update(USER_ID, created.id, { description: 'x' })).rejects.toMatchObject({
        error: { code: 'RECURRING_EXPENSE_NOT_FOUND' },
      });
    });

    it('throws CATEGORY_NOT_FOUND when updating to an unknown category', async () => {
      const { service } = buildService();
      const created = await service.create(USER_ID, baseRequest());

      await expect(service.update(USER_ID, created.id, { categoryId: 'unknown' })).rejects.toMatchObject({
        error: { code: 'CATEGORY_NOT_FOUND' },
      });
    });
  });

  describe('delete', () => {
    it('physically deletes a recurring expense (no active flag)', async () => {
      const { service, recurringExpenseRepository } = buildService();
      const created = await service.create(USER_ID, baseRequest());

      await service.delete(USER_ID, created.id);

      expect(await recurringExpenseRepository.findById(created.id, USER_ID)).toBeNull();
    });

    it('throws RECURRING_EXPENSE_NOT_FOUND for a non-existent id', async () => {
      const { service } = buildService();

      await expect(service.delete(USER_ID, 'missing-id')).rejects.toMatchObject({
        error: { code: 'RECURRING_EXPENSE_NOT_FOUND' },
      });
    });
  });
});
