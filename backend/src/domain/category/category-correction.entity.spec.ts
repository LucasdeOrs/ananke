import { DomainException } from '../shared/domain-exception';
import { CategoryCorrection } from './category-correction.entity';

describe('CategoryCorrection', () => {
  it('registers a correction with the given fields', () => {
    const correction = CategoryCorrection.register({
      userId: 'user-1',
      merchant: 'Uber',
      fromCategoryId: 'cat-transport',
      toCategoryId: 'cat-food',
    });

    expect(correction.id).toBeDefined();
    expect(correction.userId).toBe('user-1');
    expect(correction.merchant).toBe('Uber');
    expect(correction.fromCategoryId).toBe('cat-transport');
    expect(correction.toCategoryId).toBe('cat-food');
    expect(correction.correctedAt).toBeInstanceOf(Date);
  });

  it('allows a null merchant', () => {
    const correction = CategoryCorrection.register({
      userId: 'user-1',
      merchant: null,
      fromCategoryId: 'cat-transport',
      toCategoryId: 'cat-food',
    });

    expect(correction.merchant).toBeNull();
  });

  it('rejects a correction where fromCategoryId equals toCategoryId', () => {
    expect(() =>
      CategoryCorrection.register({
        userId: 'user-1',
        merchant: 'Uber',
        fromCategoryId: 'cat-transport',
        toCategoryId: 'cat-transport',
      }),
    ).toThrow(DomainException);
  });

  it('restores from persistence, including a nulled-out category (its target was deleted)', () => {
    const correctedAt = new Date('2026-08-01T00:00:00Z');
    const correction = CategoryCorrection.fromPersistence({
      id: 'correction-1',
      userId: 'user-1',
      merchant: 'Uber',
      fromCategoryId: null,
      toCategoryId: 'cat-food',
      correctedAt,
    });

    expect(correction.fromCategoryId).toBeNull();
    expect(correction.toCategoryId).toBe('cat-food');
    expect(correction.correctedAt).toBe(correctedAt);
  });
});
