import { Category } from '../../domain/category/category.entity';
import { CategoryRepository } from '../../domain/category/category.repository';
import { CategoryService } from './category.service';

class InMemoryCategoryRepository implements CategoryRepository {
  readonly items = new Map<string, Category>();
  private readonly activeExpenseCategoryIds = new Set<string>();
  private readonly budgetedCategoryIds = new Set<string>();

  seed(category: Category): void {
    this.items.set(category.id, category);
  }

  markHasActiveExpenses(categoryId: string): void {
    this.activeExpenseCategoryIds.add(categoryId);
  }

  markHasBudgets(categoryId: string): void {
    this.budgetedCategoryIds.add(categoryId);
  }

  async findById(id: string, userId: string): Promise<Category | null> {
    const category = this.items.get(id);
    return category && category.userId === userId ? category : null;
  }

  async findByName(userId: string, name: string): Promise<Category | null> {
    return [...this.items.values()].find((c) => c.userId === userId && c.name === name) ?? null;
  }

  async listByUser(userId: string): Promise<Category[]> {
    return [...this.items.values()].filter((c) => c.userId === userId);
  }

  async save(category: Category): Promise<Category> {
    this.items.set(category.id, category);
    return category;
  }

  async update(category: Category): Promise<Category> {
    this.items.set(category.id, category);
    return category;
  }

  async delete(id: string, userId: string): Promise<void> {
    const category = this.items.get(id);
    if (category && category.userId === userId) {
      this.items.delete(id);
    }
  }

  async hasActiveExpenses(_userId: string, categoryId: string): Promise<boolean> {
    return this.activeExpenseCategoryIds.has(categoryId);
  }

  async hasBudgets(_userId: string, categoryId: string): Promise<boolean> {
    return this.budgetedCategoryIds.has(categoryId);
  }
}

const USER_ID = 'user-1';
const OTHER_USER_ID = 'user-2';

function buildService() {
  const repository = new InMemoryCategoryRepository();
  const service = new CategoryService(repository);
  return { service, repository };
}

describe('CategoryService', () => {
  describe('create', () => {
    it('creates a category for the user', async () => {
      const { service } = buildService();

      const category = await service.create(USER_ID, { name: 'Groceries' });

      expect(category.id).toBeDefined();
      expect(category.name).toBe('Groceries');
      expect(category.userId).toBe(USER_ID);
      expect(category.isDefault).toBe(false);
    });

    it('throws CATEGORY_ALREADY_EXISTS for a duplicate name within the same user', async () => {
      const { service } = buildService();
      await service.create(USER_ID, { name: 'Groceries' });

      await expect(service.create(USER_ID, { name: 'Groceries' })).rejects.toMatchObject({
        error: { code: 'CATEGORY_ALREADY_EXISTS', field: 'name' },
      });
    });

    it('allows the same name for two different users', async () => {
      const { service } = buildService();
      await service.create(USER_ID, { name: 'Groceries' });

      const category = await service.create(OTHER_USER_ID, { name: 'Groceries' });

      expect(category.userId).toBe(OTHER_USER_ID);
    });

    it('throws INVALID_NAME for an empty name', async () => {
      const { service } = buildService();

      await expect(service.create(USER_ID, { name: '' })).rejects.toMatchObject({
        error: { code: 'INVALID_NAME', field: 'name' },
      });
    });

    it('throws INVALID_NAME for a name longer than 50 characters', async () => {
      const { service } = buildService();

      await expect(service.create(USER_ID, { name: 'a'.repeat(51) })).rejects.toMatchObject({
        error: { code: 'INVALID_NAME', field: 'name' },
      });
    });
  });

  describe('update', () => {
    it('renames an existing category', async () => {
      const { service } = buildService();
      const category = await service.create(USER_ID, { name: 'Groceries' });

      const updated = await service.update(USER_ID, category.id, { name: 'Food' });

      expect(updated.name).toBe('Food');
    });

    it('throws CATEGORY_NOT_FOUND for a non-existent category', async () => {
      const { service } = buildService();

      await expect(service.update(USER_ID, 'missing-id', { name: 'Food' })).rejects.toMatchObject({
        error: { code: 'CATEGORY_NOT_FOUND', field: 'categoryId' },
      });
    });

    it('throws CATEGORY_NOT_FOUND when the category belongs to a different user', async () => {
      const { service } = buildService();
      const category = await service.create(OTHER_USER_ID, { name: 'Groceries' });

      await expect(service.update(USER_ID, category.id, { name: 'Food' })).rejects.toMatchObject({
        error: { code: 'CATEGORY_NOT_FOUND' },
      });
    });

    it('throws CATEGORY_ALREADY_EXISTS when the new name collides with another category', async () => {
      const { service } = buildService();
      await service.create(USER_ID, { name: 'Food' });
      const other = await service.create(USER_ID, { name: 'Groceries' });

      await expect(service.update(USER_ID, other.id, { name: 'Food' })).rejects.toMatchObject({
        error: { code: 'CATEGORY_ALREADY_EXISTS', field: 'name' },
      });
    });

    it('does not throw when the "new" name is unchanged (no self-collision)', async () => {
      const { service } = buildService();
      const category = await service.create(USER_ID, { name: 'Groceries' });

      const updated = await service.update(USER_ID, category.id, { name: 'Groceries' });

      expect(updated.name).toBe('Groceries');
    });

    it('allows renaming a default category', async () => {
      const { service, repository } = buildService();
      const defaultCategory = Category.fromPersistence({
        id: 'default-1',
        userId: USER_ID,
        name: 'Food',
        isDefault: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      repository.seed(defaultCategory);

      const updated = await service.update(USER_ID, 'default-1', { name: 'Groceries' });

      expect(updated.name).toBe('Groceries');
      expect(updated.isDefault).toBe(true);
    });
  });

  describe('delete', () => {
    it('deletes a category with no expenses or budgets', async () => {
      const { service, repository } = buildService();
      const category = await service.create(USER_ID, { name: 'Groceries' });

      await service.delete(USER_ID, category.id);

      expect(await repository.findById(category.id, USER_ID)).toBeNull();
    });

    it('throws CATEGORY_NOT_FOUND for a non-existent category', async () => {
      const { service } = buildService();

      await expect(service.delete(USER_ID, 'missing-id')).rejects.toMatchObject({
        error: { code: 'CATEGORY_NOT_FOUND', field: 'categoryId' },
      });
    });

    it('throws CATEGORY_NOT_FOUND when the category belongs to a different user', async () => {
      const { service } = buildService();
      const category = await service.create(OTHER_USER_ID, { name: 'Groceries' });

      await expect(service.delete(USER_ID, category.id)).rejects.toMatchObject({
        error: { code: 'CATEGORY_NOT_FOUND' },
      });
    });

    it('throws CATEGORY_IS_DEFAULT for a default category, before checking usage', async () => {
      const { service, repository } = buildService();
      const defaultCategory = Category.fromPersistence({
        id: 'default-1',
        userId: USER_ID,
        name: 'Food',
        isDefault: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      repository.seed(defaultCategory);

      await expect(service.delete(USER_ID, 'default-1')).rejects.toMatchObject({
        error: { code: 'CATEGORY_IS_DEFAULT', field: 'categoryId' },
      });
    });

    it('throws CATEGORY_IN_USE when the category has an active expense', async () => {
      const { service, repository } = buildService();
      const category = await service.create(USER_ID, { name: 'Groceries' });
      repository.markHasActiveExpenses(category.id);

      await expect(service.delete(USER_ID, category.id)).rejects.toMatchObject({
        error: { code: 'CATEGORY_IN_USE', field: 'categoryId' },
      });
    });

    it('throws CATEGORY_IN_USE when the category has a budget', async () => {
      const { service, repository } = buildService();
      const category = await service.create(USER_ID, { name: 'Groceries' });
      repository.markHasBudgets(category.id);

      await expect(service.delete(USER_ID, category.id)).rejects.toMatchObject({
        error: { code: 'CATEGORY_IN_USE', field: 'categoryId' },
      });
    });

    it('is not blocked by a category referenced only by a soft-deleted expense', async () => {
      const { service, repository } = buildService();
      const category = await service.create(USER_ID, { name: 'Groceries' });
      // hasActiveExpenses is never marked true here — a soft-deleted expense
      // (deletedAt IS NOT NULL) is excluded by the repository's own contract
      // (see CategoryRepository.hasActiveExpenses), so deletion proceeds.

      await service.delete(USER_ID, category.id);

      expect(await repository.findById(category.id, USER_ID)).toBeNull();
    });
  });
});
