import { Injectable } from '@nestjs/common';
import { CategoryCorrection } from '../../domain/category/category-correction.entity';
import { CategoryCorrectionRepository } from '../../domain/category/category-correction.repository';
import { PrismaService } from '../prisma/prisma.service';

interface CategoryCorrectionRow {
  id: string;
  userId: string;
  merchant: string | null;
  fromCategoryId: string | null;
  toCategoryId: string | null;
  correctedAt: Date;
}

@Injectable()
export class PrismaCategoryCorrectionRepository implements CategoryCorrectionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(correction: CategoryCorrection): Promise<CategoryCorrection> {
    const row = await this.prisma.categoryCorrection.create({ data: toPersistence(correction) });
    return toDomain(row);
  }

  async countByMerchantAndCategory(userId: string, merchant: string | null): Promise<Record<string, number>> {
    const rows = await this.prisma.categoryCorrection.groupBy({
      by: ['toCategoryId'],
      _count: { _all: true },
      where: {
        userId,
        toCategoryId: { not: null },
        merchant: merchant === null ? null : { equals: merchant, mode: 'insensitive' },
      },
    });

    const counts: Record<string, number> = {};
    for (const row of rows) {
      if (row.toCategoryId) {
        counts[row.toCategoryId] = row._count._all;
      }
    }
    return counts;
  }
}

function toPersistence(correction: CategoryCorrection) {
  return {
    id: correction.id,
    userId: correction.userId,
    merchant: correction.merchant,
    fromCategoryId: correction.fromCategoryId,
    toCategoryId: correction.toCategoryId,
    correctedAt: correction.correctedAt,
  };
}

function toDomain(row: CategoryCorrectionRow): CategoryCorrection {
  return CategoryCorrection.fromPersistence({
    id: row.id,
    userId: row.userId,
    merchant: row.merchant,
    fromCategoryId: row.fromCategoryId,
    toCategoryId: row.toCategoryId,
    correctedAt: row.correctedAt,
  });
}
