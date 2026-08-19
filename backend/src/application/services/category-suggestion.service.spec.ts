import { ExpenseRepository } from '../../domain/expense/expense.repository';
import { CategoryCorrectionService } from './category-correction.service';
import { CategorySuggestionService } from './category-suggestion.service';

const USER_ID = 'user-1';

function buildService(
  historyByMerchant: Record<string, Record<string, number>>,
  correctionsByMerchant: Record<string, Record<string, number>> = {},
) {
  const historyCalls: Array<{ userId: string; merchant: string }> = [];
  const correctionCalls: Array<{ userId: string; merchant: string | null }> = [];

  const expenses = {
    countActiveByMerchantAndCategory: async (userId: string, merchant: string) => {
      historyCalls.push({ userId, merchant });
      return historyByMerchant[merchant.toLowerCase()] ?? {};
    },
  } as unknown as ExpenseRepository;

  const categoryCorrections = {
    countByMerchant: async (userId: string, merchant: string | null) => {
      correctionCalls.push({ userId, merchant });
      return (merchant && correctionsByMerchant[merchant.toLowerCase()]) ?? {};
    },
  } as unknown as CategoryCorrectionService;

  return { service: new CategorySuggestionService(expenses, categoryCorrections), historyCalls, correctionCalls };
}

describe('CategorySuggestionService', () => {
  it('returns null when there is no history and no corrections for this merchant', async () => {
    const { service } = buildService({});

    const result = await service.suggestForMerchant(USER_ID, 'Unknown Merchant');

    expect(result).toBeNull();
  });

  it('returns the most frequent category from expense history when there are no corrections', async () => {
    const { service, historyCalls, correctionCalls } = buildService({
      uber: { 'cat-transport': 7, 'cat-dating': 1 },
    });

    const result = await service.suggestForMerchant(USER_ID, 'Uber');

    expect(result).toEqual({ categoryId: 'cat-transport', occurrences: 7, totalMatches: 8, source: 'history' });
    expect(historyCalls).toEqual([{ userId: USER_ID, merchant: 'Uber' }]);
    expect(correctionCalls).toEqual([{ userId: USER_ID, merchant: 'Uber' }]);
  });

  it('prefers explicit corrections over conflicting expense-history majority', async () => {
    const { service } = buildService(
      { uber: { 'cat-transport': 7, 'cat-dating': 1 } },
      { uber: { 'cat-dating': 2 } },
    );

    const result = await service.suggestForMerchant(USER_ID, 'Uber');

    expect(result).toEqual({ categoryId: 'cat-dating', occurrences: 2, totalMatches: 2, source: 'correction' });
  });
});
