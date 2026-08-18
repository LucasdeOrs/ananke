import { Category } from '../../domain/category/category.entity';

// Deliberately minimal — color/icon/isDefault exist on the persistence
// model but are not exposed here (approved Phase 3.2 decision).
export interface CategoryView {
  id: string;
  name: string;
}

export interface ListCategoriesResult {
  categories: CategoryView[];
}

export interface CreateCategoryRequest {
  name: string;
}

export interface UpdateCategoryRequest {
  name?: string;
}

export function toCategoryView(category: Category): CategoryView {
  return { id: category.id, name: category.name };
}
