import { Inject, Injectable } from '@nestjs/common';
import { CategoryCorrection } from '../../domain/category/category-correction.entity';
import { CategoryCorrectionRepository } from '../../domain/category/category-correction.repository';
import { CATEGORY_CORRECTION_REPOSITORY } from '../../infrastructure/persistence/tokens';

// Financial Core (Decision Engine) for recording category corrections
// (Phase 3.8 — the "Learning" policy in docs/Agent-specification.md). Thin:
// validates via the entity, persists, nothing else. Never called from
// register() — only ExpenseService.update() calls this, and only when
// categoryId actually changes.
@Injectable()
export class CategoryCorrectionService {
  constructor(
    @Inject(CATEGORY_CORRECTION_REPOSITORY) private readonly corrections: CategoryCorrectionRepository,
  ) {}

  async record(userId: string, merchant: string | null, fromCategoryId: string, toCategoryId: string): Promise<void> {
    const correction = CategoryCorrection.register({ userId, merchant, fromCategoryId, toCategoryId });
    await this.corrections.create(correction);
  }

  async countByMerchant(userId: string, merchant: string | null): Promise<Record<string, number>> {
    return this.corrections.countByMerchantAndCategory(userId, merchant);
  }
}
