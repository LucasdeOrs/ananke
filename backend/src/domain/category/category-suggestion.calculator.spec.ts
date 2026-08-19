import { suggestCategoryForMerchant } from './category-suggestion.calculator';

describe('suggestCategoryForMerchant', () => {
  it('returns null when there is no history and no correction for this merchant', () => {
    expect(suggestCategoryForMerchant({}, {})).toBeNull();
  });

  it('returns the single category from history when there is only one and no corrections', () => {
    const result = suggestCategoryForMerchant({ 'cat-transport': 5 }, {});
    expect(result).toEqual({ categoryId: 'cat-transport', occurrences: 5, totalMatches: 5, source: 'history' });
  });

  it('returns the most frequent history category and the total across all categories seen', () => {
    const result = suggestCategoryForMerchant({ 'cat-food': 2, 'cat-dating': 6, 'cat-other': 1 }, {});
    expect(result).toEqual({ categoryId: 'cat-dating', occurrences: 6, totalMatches: 9, source: 'history' });
  });

  it('prefers a correction over conflicting majority history, even a single one', () => {
    const result = suggestCategoryForMerchant({ 'cat-food': 5, 'cat-dating': 1 }, { 'cat-dating': 1 });
    expect(result).toEqual({ categoryId: 'cat-dating', occurrences: 1, totalMatches: 1, source: 'correction' });
  });

  it('returns the most frequent correction when there is more than one', () => {
    const result = suggestCategoryForMerchant({}, { 'cat-food': 1, 'cat-dating': 3 });
    expect(result).toEqual({ categoryId: 'cat-dating', occurrences: 3, totalMatches: 4, source: 'correction' });
  });

  it('falls back to history when there are no corrections for this merchant', () => {
    const result = suggestCategoryForMerchant({ 'cat-transport': 2 }, {});
    expect(result?.source).toBe('history');
  });
});
