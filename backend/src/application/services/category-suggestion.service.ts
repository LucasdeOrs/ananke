import { Inject, Injectable } from '@nestjs/common';
import { ExpenseRepository } from '../../domain/expense/expense.repository';
import { CategorySuggestion, suggestCategoryForMerchant } from '../../domain/category/category-suggestion.calculator';
import { EXPENSE_REPOSITORY } from '../../infrastructure/persistence/tokens';

// Financial Core (Decision Engine) for Better Categorization (Phase 3.7,
// approved Option A — no persisted merchant->category mapping, no new
// domain entity). Purely a read over the user's own Expense history —
// never writes anything, never decides a category on its own.
@Injectable()
export class CategorySuggestionService {
  constructor(@Inject(EXPENSE_REPOSITORY) private readonly expenses: ExpenseRepository) {}

  async suggestForMerchant(userId: string, merchant: string): Promise<CategorySuggestion | null> {
    const counts = await this.expenses.countActiveByMerchantAndCategory(userId, merchant);
    return suggestCategoryForMerchant(counts);
  }
}
