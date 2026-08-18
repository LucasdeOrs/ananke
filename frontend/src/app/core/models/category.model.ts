// Mirrors GET/POST/PUT/DELETE /api/v1/categories (Phase 3.2 — full CRUD).
// Deliberately minimal (id/name only), matching the backend's CategoryView —
// color/icon/isDefault exist on the backend's persistence model but are not
// exposed through this contract (approved Phase 3.2 decision).
export interface Category {
  id: string;
  name: string;
}

export interface CategoryListResult {
  categories: Category[];
}

export interface CreateCategoryRequest {
  name: string;
}

export interface UpdateCategoryRequest {
  name?: string;
}
