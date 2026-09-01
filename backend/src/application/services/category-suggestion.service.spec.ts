import { ExpenseRepository } from '../../domain/expense/expense.repository';
import { CategorySuggestionService } from './category-suggestion.service';

const USER_ID = 'user-1';

function buildService(countsByMerchant: Record<string, Record<string, number>>) {
  const calls: Array<{ userId: string; merchant: string }> = [];
  const expenses = {
    countActiveByMerchantAndCategory: async (userId: string, merchant: string) => {
      calls.push({ userId, merchant });
      return countsByMerchant[merchant.toLowerCase()] ?? {};
    },
  } as unknown as ExpenseRepository;

  return { service: new CategorySuggestionService(expenses), calls };
}

describe('CategorySuggestionService', () => {
  it('returns null when the repository has no matching history', async () => {
    const { service } = buildService({});

    const result = await service.suggestForMerchant(USER_ID, 'Unknown Merchant');

    expect(result).toBeNull();
  });

  it('returns the most frequent category from the repository counts', async () => {
    const { service, calls } = buildService({ uber: { 'cat-transport': 7, 'cat-dating': 1 } });

    const result = await service.suggestForMerchant(USER_ID, 'Uber');

    expect(result).toEqual({ categoryId: 'cat-transport', occurrences: 7, totalMatches: 8 });
    expect(calls).toEqual([{ userId: USER_ID, merchant: 'Uber' }]);
  });
});
