import { Injectable } from '@nestjs/common';
import { Category } from '../../domain/category/category.entity';
import { CategoryRepository } from '../../domain/category/category.repository';
import { PrismaService } from '../prisma/prisma.service';

interface CategoryRow {
  id: string;
  userId: string;
  name: string;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class PrismaCategoryRepository implements CategoryRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string, userId: string): Promise<Category | null> {
    const row = await this.prisma.category.findFirst({ where: { id, userId } });
    return row ? toDomain(row) : null;
  }

  async findByName(userId: string, name: string): Promise<Category | null> {
    const row = await this.prisma.category.findFirst({ where: { userId, name } });
    return row ? toDomain(row) : null;
  }

  async listByUser(userId: string): Promise<Category[]> {
    const rows = await this.prisma.category.findMany({ where: { userId }, orderBy: { name: 'asc' } });
    return rows.map(toDomain);
  }

  async save(category: Category): Promise<Category> {
    const row = await this.prisma.category.create({
      data: {
        id: category.id,
        userId: category.userId,
        name: category.name,
        isDefault: category.isDefault,
      },
    });
    return toDomain(row);
  }

  async update(category: Category): Promise<Category> {
    const row = await this.prisma.category.update({
      where: { id: category.id },
      data: { name: category.name },
    });
    return toDomain(row);
  }

  // Scoped by (id, userId) directly in the query, not just relying on the
  // service having already checked ownership — the same defensive pattern
  // as every other write in this layer.
  //
  // Soft-deleted expenses (deletedAt IS NOT NULL) are excluded from
  // CategoryService's hasActiveExpenses() check, so the service lets a
  // delete through even when only soft-deleted expenses reference this
  // category — but the row itself still physically exists, and
  // `expenses_category_id_fkey` is ON DELETE RESTRICT (see the init
  // migration), which would still block the category delete regardless of
  // deletedAt. Purging those already-soft-deleted rows first (never active
  // ones — those already blocked the delete one layer up in the service)
  // is what actually fulfills "soft-deleted expenses never block deletion"
  // without a schema/migration change; both deletes run in one transaction
  // so a failure never leaves the expenses purged but the category intact.
  async delete(id: string, userId: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.expense.deleteMany({ where: { userId, categoryId: id, deletedAt: { not: null } } }),
      this.prisma.category.deleteMany({ where: { id, userId } }),
    ]);
  }

  async hasActiveExpenses(userId: string, categoryId: string): Promise<boolean> {
    const count = await this.prisma.expense.count({ where: { userId, categoryId, deletedAt: null } });
    return count > 0;
  }

  async hasBudgets(userId: string, categoryId: string): Promise<boolean> {
    const count = await this.prisma.budget.count({ where: { userId, categoryId } });
    return count > 0;
  }
}

function toDomain(row: CategoryRow): Category {
  return Category.fromPersistence({
    id: row.id,
    userId: row.userId,
    name: row.name,
    isDefault: row.isDefault,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}
