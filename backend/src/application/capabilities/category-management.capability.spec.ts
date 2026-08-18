import { Category } from '../../domain/category/category.entity';
import { CategoryRepository } from '../../domain/category/category.repository';
import { CategoryService } from '../services/category.service';
import { CategoryManagementCapability } from './category-management.capability';

const USER_ID = 'user-1';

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
    const index = this.categories.findIndex((c) => c.id === category.id);
    this.categories[index] = category;
    return category;
  }

  async delete(id: string, userId: string): Promise<void> {
    const index = this.categories.findIndex((c) => c.id === id && c.userId === userId);
    if (index >= 0) {
      this.categories.splice(index, 1);
    }
  }

  async hasActiveExpenses(): Promise<boolean> {
    return false;
  }

  async hasBudgets(): Promise<boolean> {
    return false;
  }
}

describe('CategoryManagementCapability', () => {
  it('lists the categories belonging to the user, in a minimal view shape', async () => {
    const repository = new InMemoryCategoryRepository([
      fakeCategory('cat-1', USER_ID, 'Food'),
      fakeCategory('cat-2', USER_ID, 'Shopping'),
      fakeCategory('cat-3', 'other-user', 'Health'),
    ]);
    const capability = new CategoryManagementCapability(new CategoryService(repository));

    const result = await capability.list(USER_ID);

    expect(result).toEqual({
      categories: [
        { id: 'cat-1', name: 'Food' },
        { id: 'cat-2', name: 'Shopping' },
      ],
    });
  });

  it('returns an empty list for a user with no categories', async () => {
    const repository = new InMemoryCategoryRepository([]);
    const capability = new CategoryManagementCapability(new CategoryService(repository));

    const result = await capability.list(USER_ID);

    expect(result).toEqual({ categories: [] });
  });

  it('create() delegates to CategoryService and returns a minimal CategoryView', async () => {
    const repository = new InMemoryCategoryRepository([]);
    const capability = new CategoryManagementCapability(new CategoryService(repository));

    const result = await capability.create(USER_ID, { name: 'Groceries' });

    expect(result.name).toBe('Groceries');
    expect(Object.keys(result).sort()).toEqual(['id', 'name']);
  });

  it('update() delegates to CategoryService and returns the renamed view', async () => {
    const repository = new InMemoryCategoryRepository([]);
    const capability = new CategoryManagementCapability(new CategoryService(repository));
    const created = await capability.create(USER_ID, { name: 'Groceries' });

    const result = await capability.update(USER_ID, created.id, { name: 'Food' });

    expect(result).toEqual({ id: created.id, name: 'Food' });
  });

  it('delete() delegates to CategoryService and removes the category', async () => {
    const repository = new InMemoryCategoryRepository([]);
    const capability = new CategoryManagementCapability(new CategoryService(repository));
    const created = await capability.create(USER_ID, { name: 'Groceries' });

    await capability.delete(USER_ID, created.id);

    const result = await capability.list(USER_ID);
    expect(result).toEqual({ categories: [] });
  });
});
