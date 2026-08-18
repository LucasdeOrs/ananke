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

// GET /categories/suggest — Better Categorization (Phase 3.7). `null` means
// no history exists for this merchant; the caller (AI or a future UI)
// falls back to classifying by context as usual.
export interface CategorySuggestionResult {
  merchant: string;
  categoryId: string;
  occurrences: number;
  totalMatches: number;
}

export function toCategoryView(category: Category): CategoryView {
  return { id: category.id, name: category.name };
}
