import { suggestCategoryForMerchant } from './category-suggestion.calculator';

describe('suggestCategoryForMerchant', () => {
  it('returns null when there is no history for this merchant', () => {
    expect(suggestCategoryForMerchant({})).toBeNull();
  });

  it('returns the single category when there is only one', () => {
    const result = suggestCategoryForMerchant({ 'cat-transport': 5 });
    expect(result).toEqual({ categoryId: 'cat-transport', occurrences: 5, totalMatches: 5 });
  });

  it('returns the most frequent category and the total across all categories seen', () => {
    const result = suggestCategoryForMerchant({ 'cat-food': 2, 'cat-dating': 6, 'cat-other': 1 });
    expect(result).toEqual({ categoryId: 'cat-dating', occurrences: 6, totalMatches: 9 });
  });
});
