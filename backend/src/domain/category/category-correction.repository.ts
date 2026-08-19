import { CategoryCorrection } from './category-correction.entity';

export interface CategoryCorrectionRepository {
  create(correction: CategoryCorrection): Promise<CategoryCorrection>;
  // All-time (not period-scoped), same convention as
  // ExpenseRepository.countActiveByMerchantAndCategory. Case-insensitive
  // exact match on `merchant`. Excludes rows whose toCategoryId has been
  // nulled out (its target category was deleted) — nothing left to suggest.
  countByMerchantAndCategory(userId: string, merchant: string | null): Promise<Record<string, number>>;
}
