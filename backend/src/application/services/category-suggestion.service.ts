import { Inject, Injectable } from '@nestjs/common';
import { ExpenseRepository } from '../../domain/expense/expense.repository';
import { CategorySuggestion, suggestCategoryForMerchant } from '../../domain/category/category-suggestion.calculator';
import { EXPENSE_REPOSITORY } from '../../infrastructure/persistence/tokens';
import { CategoryCorrectionService } from './category-correction.service';

// Financial Core (Decision Engine) for Better Categorization (Phase 3.7,
// approved Option A — no persisted merchant->category mapping, no new
// domain entity). Reads the user's own Expense history plus (Phase 3.8)
// any explicit category corrections for this merchant — never writes
// anything, never decides a category on its own.
@Injectable()
export class CategorySuggestionService {
  constructor(
    @Inject(EXPENSE_REPOSITORY) private readonly expenses: ExpenseRepository,
    private readonly categoryCorrections: CategoryCorrectionService,
  ) {}

  async suggestForMerchant(userId: string, merchant: string): Promise<CategorySuggestion | null> {
    const [historyCounts, correctionCounts] = await Promise.all([
      this.expenses.countActiveByMerchantAndCategory(userId, merchant),
      this.categoryCorrections.countByMerchant(userId, merchant),
    ]);
    return suggestCategoryForMerchant(historyCounts, correctionCounts);
  }
}
