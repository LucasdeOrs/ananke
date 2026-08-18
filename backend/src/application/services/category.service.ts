import { Inject, Injectable } from '@nestjs/common';
import { Category } from '../../domain/category/category.entity';
import { CategoryRepository } from '../../domain/category/category.repository';
import { DomainException } from '../../domain/shared/domain-exception';
import { CATEGORY_REPOSITORY } from '../../infrastructure/persistence/tokens';
import { CreateCategoryRequest, UpdateCategoryRequest } from '../contracts/category.contracts';

// Financial Core surface for Categories. Phase 3.2 — full CRUD. Duplicate
// names and in-use checks are always pre-validated here, never inferred
// from a database constraint failure (the `categories_*_id_fkey` RESTRICT
// constraints exist as a safety net, not as the business-error mechanism).
@Injectable()
export class CategoryService {
  constructor(@Inject(CATEGORY_REPOSITORY) private readonly categories: CategoryRepository) {}

  async list(userId: string): Promise<Category[]> {
    return this.categories.listByUser(userId);
  }

  async create(userId: string, request: CreateCategoryRequest): Promise<Category> {
    const category = Category.register({ userId, name: request.name });
    await this.assertNameAvailable(userId, category.name);
    return this.categories.save(category);
  }

  async update(userId: string, categoryId: string, request: UpdateCategoryRequest): Promise<Category> {
    const category = await this.getOrThrow(userId, categoryId);

    if (request.name !== undefined) {
      const trimmedName = request.name.trim();
      if (trimmedName !== category.name) {
        await this.assertNameAvailable(userId, trimmedName);
      }
      category.updateName(request.name);
    }

    return this.categories.update(category);
  }

  async delete(userId: string, categoryId: string): Promise<void> {
    const category = await this.getOrThrow(userId, categoryId);
    category.assertDeletable();

    const [hasExpenses, hasBudgets] = await Promise.all([
      this.categories.hasActiveExpenses(userId, categoryId),
      this.categories.hasBudgets(userId, categoryId),
    ]);
    if (hasExpenses || hasBudgets) {
      throw new DomainException({
        code: 'CATEGORY_IN_USE',
        message: 'This category is used by existing expenses or budgets and cannot be deleted.',
        field: 'categoryId',
      });
    }

    await this.categories.delete(categoryId, userId);
  }

  private async assertNameAvailable(userId: string, name: string): Promise<void> {
    const existing = await this.categories.findByName(userId, name);
    if (existing) {
      throw new DomainException({
        code: 'CATEGORY_ALREADY_EXISTS',
        message: 'A category with this name already exists.',
        field: 'name',
      });
    }
  }

  private async getOrThrow(userId: string, categoryId: string): Promise<Category> {
    const category = await this.categories.findById(categoryId, userId);
    if (!category) {
      throw new DomainException({ code: 'CATEGORY_NOT_FOUND', message: 'Category not found.', field: 'categoryId' });
    }
    return category;
  }
}
