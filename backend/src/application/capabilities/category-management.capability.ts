import { Injectable } from '@nestjs/common';
import { CategorySuggestionService } from '../services/category-suggestion.service';
import { CategoryService } from '../services/category.service';
import {
  CategorySuggestionResult,
  CategoryView,
  CreateCategoryRequest,
  ListCategoriesResult,
  UpdateCategoryRequest,
  toCategoryView,
} from '../contracts/category.contracts';

// Orchestration only — surface for the future AI Layer and the frontend.
// Phase 3.2 — full CRUD, all business rules (duplicate names, in-use checks,
// default-category protection) live in CategoryService, not here.
// Phase 3.7 added `suggestForMerchant` (Better Categorization) — a
// read-only helper, not a CRUD operation, so it composes
// CategorySuggestionService instead of CategoryService.
@Injectable()
export class CategoryManagementCapability {
  constructor(
    private readonly categoryService: CategoryService,
    private readonly categorySuggestionService: CategorySuggestionService,
  ) {}

  async list(userId: string): Promise<ListCategoriesResult> {
    const categories = await this.categoryService.list(userId);
    return { categories: categories.map(toCategoryView) };
  }

  async create(userId: string, request: CreateCategoryRequest): Promise<CategoryView> {
    const category = await this.categoryService.create(userId, request);
    return toCategoryView(category);
  }

  async update(userId: string, categoryId: string, request: UpdateCategoryRequest): Promise<CategoryView> {
    const category = await this.categoryService.update(userId, categoryId, request);
    return toCategoryView(category);
  }

  async delete(userId: string, categoryId: string): Promise<void> {
    await this.categoryService.delete(userId, categoryId);
  }

  async suggestForMerchant(userId: string, merchant: string): Promise<CategorySuggestionResult | null> {
    const suggestion = await this.categorySuggestionService.suggestForMerchant(userId, merchant);
    if (!suggestion) {
      return null;
    }
    return { merchant, ...suggestion };
  }
}
