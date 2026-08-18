import { Injectable } from '@nestjs/common';
import { CategoryService } from '../services/category.service';
import {
  CategoryView,
  CreateCategoryRequest,
  ListCategoriesResult,
  UpdateCategoryRequest,
  toCategoryView,
} from '../contracts/category.contracts';

// Orchestration only — surface for the future AI Layer and the frontend.
// Phase 3.2 — full CRUD, all business rules (duplicate names, in-use checks,
// default-category protection) live in CategoryService, not here.
@Injectable()
export class CategoryManagementCapability {
  constructor(private readonly categoryService: CategoryService) {}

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
}
