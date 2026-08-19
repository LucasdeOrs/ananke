import { CategoryCorrection } from '../../domain/category/category-correction.entity';
import { CategoryCorrectionRepository } from '../../domain/category/category-correction.repository';
import { CategoryCorrectionService } from './category-correction.service';

class InMemoryCategoryCorrectionRepository implements CategoryCorrectionRepository {
  readonly items: CategoryCorrection[] = [];

  async create(correction: CategoryCorrection): Promise<CategoryCorrection> {
    this.items.push(correction);
    return correction;
  }

  async countByMerchantAndCategory(userId: string, merchant: string | null): Promise<Record<string, number>> {
    const counts: Record<string, number> = {};
    for (const c of this.items) {
      if (c.userId === userId && (c.merchant ?? '') === (merchant ?? '') && c.toCategoryId) {
        counts[c.toCategoryId] = (counts[c.toCategoryId] ?? 0) + 1;
      }
    }
    return counts;
  }
}

describe('CategoryCorrectionService', () => {
  it('records a correction via the repository', async () => {
    const repository = new InMemoryCategoryCorrectionRepository();
    const service = new CategoryCorrectionService(repository);

    await service.record('user-1', 'Uber', 'cat-transport', 'cat-food');

    expect(repository.items).toHaveLength(1);
    expect(repository.items[0]).toMatchObject({
      userId: 'user-1',
      merchant: 'Uber',
      fromCategoryId: 'cat-transport',
      toCategoryId: 'cat-food',
    });
  });

  it('counts corrections by merchant and category', async () => {
    const repository = new InMemoryCategoryCorrectionRepository();
    const service = new CategoryCorrectionService(repository);

    await service.record('user-1', 'Uber', 'cat-transport', 'cat-food');
    await service.record('user-1', 'Uber', 'cat-transport', 'cat-food');
    await service.record('user-1', 'Uber', 'cat-dating', 'cat-food');
    await service.record('user-1', 'Other Merchant', 'cat-transport', 'cat-dating');

    const counts = await service.countByMerchant('user-1', 'Uber');

    expect(counts).toEqual({ 'cat-food': 3 });
  });
});
