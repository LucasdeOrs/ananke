import { Category } from './category.entity';

export interface CategoryRepository {
  findById(id: string, userId: string): Promise<Category | null>;
  findByName(userId: string, name: string): Promise<Category | null>;
  // Used by the Conversation Service to build AI context (category names ->
  // ids) — never called by the AI itself, which has no repository access.
  listByUser(userId: string): Promise<Category[]>;
  save(category: Category): Promise<Category>;
  update(category: Category): Promise<Category>;
  // Also purges any expenses already soft-deleted under this category — see
  // the Prisma implementation for why: their row still physically exists,
  // so the RESTRICT foreign key would otherwise block this even though
  // hasActiveExpenses() (correctly) never counted them.
  delete(id: string, userId: string): Promise<void>;
  // Both used to enforce CATEGORY_IN_USE before a delete. Active expenses
  // only (deletedAt IS NULL), matching ExpenseRepository's own convention —
  // a category referenced only by soft-deleted expenses is deletable.
  hasActiveExpenses(userId: string, categoryId: string): Promise<boolean>;
  hasBudgets(userId: string, categoryId: string): Promise<boolean>;
}
