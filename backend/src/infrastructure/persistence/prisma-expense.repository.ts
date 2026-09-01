import { Injectable } from '@nestjs/common';
import { Expense as PrismaExpense, Prisma } from '@prisma/client';
import { Expense } from '../../domain/expense/expense.entity';
import {
  ExpenseAmountFilter,
  ExpenseListFilter,
  ExpenseListResult,
  ExpenseRepository,
} from '../../domain/expense/expense.repository';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PrismaExpenseRepository implements ExpenseRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(expense: Expense): Promise<Expense> {
    const row = await this.prisma.expense.create({ data: toPersistence(expense) });
    return toDomain(row);
  }

  async update(expense: Expense): Promise<Expense> {
    const row = await this.prisma.expense.update({
      where: { id: expense.id },
      data: toPersistence(expense),
    });
    return toDomain(row);
  }

  async findById(id: string, userId: string): Promise<Expense | null> {
    const row = await this.prisma.expense.findFirst({ where: { id, userId, deletedAt: null } });
    return row ? toDomain(row) : null;
  }

  async list(userId: string, filter: ExpenseListFilter): Promise<ExpenseListResult> {
    const where: Prisma.ExpenseWhereInput = { userId, deletedAt: null };

    if (filter.categoryId) {
      where.categoryId = filter.categoryId;
    }
    if (filter.month && filter.year) {
      const start = new Date(Date.UTC(filter.year, filter.month - 1, 1));
      const end = new Date(Date.UTC(filter.year, filter.month, 1));
      where.occurredAt = { gte: start, lt: end };
    }

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.expense.findMany({
        where,
        orderBy: { occurredAt: 'desc' },
        take: filter.limit ?? 50,
        skip: filter.offset ?? 0,
      }),
      this.prisma.expense.count({ where }),
    ]);

    return { items: rows.map(toDomain), total };
  }

  async sumActiveAmount(userId: string, filter: ExpenseAmountFilter): Promise<number> {
    const start = new Date(Date.UTC(filter.year, filter.month - 1, 1));
    const end = new Date(Date.UTC(filter.year, filter.month, 1));

    const result = await this.prisma.expense.aggregate({
      _sum: { amount: true },
      where: {
        userId,
        categoryId: filter.categoryId,
        deletedAt: null,
        occurredAt: { gte: start, lt: end },
      },
    });

    return result._sum.amount ?? 0;
  }

  async sumActiveAmountForPeriod(userId: string, month: number, year: number): Promise<number> {
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 1));

    const result = await this.prisma.expense.aggregate({
      _sum: { amount: true },
      where: {
        userId,
        deletedAt: null,
        occurredAt: { gte: start, lt: end },
      },
    });

    return result._sum.amount ?? 0;
  }

  async sumActiveAmountsByCategories(
    userId: string,
    categoryIds: string[],
    month: number,
    year: number,
  ): Promise<Record<string, number>> {
    const sums: Record<string, number> = {};
    for (const categoryId of categoryIds) {
      sums[categoryId] = 0;
    }
    if (categoryIds.length === 0) {
      return sums;
    }

    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 1));

    const rows = await this.prisma.expense.groupBy({
      by: ['categoryId'],
      _sum: { amount: true },
      where: {
        userId,
        categoryId: { in: categoryIds },
        deletedAt: null,
        occurredAt: { gte: start, lt: end },
      },
    });

    for (const row of rows) {
      sums[row.categoryId] = row._sum.amount ?? 0;
    }

    return sums;
  }

  async findMaterializedRecurringExpenseIds(
    userId: string,
    recurringExpenseIds: string[],
    month: number,
    year: number,
  ): Promise<Set<string>> {
    if (recurringExpenseIds.length === 0) {
      return new Set();
    }

    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 1));

    const rows = await this.prisma.expense.findMany({
      where: {
        userId,
        recurringExpenseId: { in: recurringExpenseIds },
        occurrenceDate: { gte: start, lt: end },
      },
      select: { recurringExpenseId: true },
    });

    return new Set(rows.map((row) => row.recurringExpenseId as string));
  }

  async createManyMaterialized(expenses: Expense[]): Promise<void> {
    if (expenses.length === 0) {
      return;
    }
    await this.prisma.expense.createMany({
      data: expenses.map(toPersistence),
      skipDuplicates: true,
    });
  }

  async sumActiveAmountForDateRange(userId: string, start: Date, end: Date): Promise<number> {
    const result = await this.prisma.expense.aggregate({
      _sum: { amount: true },
      where: {
        userId,
        deletedAt: null,
        occurredAt: { gte: start, lt: end },
      },
    });

    return result._sum.amount ?? 0;
  }

  async sumActiveAmountsByCategoriesForDateRange(
    userId: string,
    categoryIds: string[],
    start: Date,
    end: Date,
  ): Promise<Record<string, number>> {
    const sums: Record<string, number> = {};
    for (const categoryId of categoryIds) {
      sums[categoryId] = 0;
    }
    if (categoryIds.length === 0) {
      return sums;
    }

    const rows = await this.prisma.expense.groupBy({
      by: ['categoryId'],
      _sum: { amount: true },
      where: {
        userId,
        categoryId: { in: categoryIds },
        deletedAt: null,
        occurredAt: { gte: start, lt: end },
      },
    });

    for (const row of rows) {
      sums[row.categoryId] = row._sum.amount ?? 0;
    }

    return sums;
  }

  async countActiveByMerchantAndCategory(userId: string, merchant: string): Promise<Record<string, number>> {
    const rows = await this.prisma.expense.groupBy({
      by: ['categoryId'],
      _count: { _all: true },
      where: {
        userId,
        deletedAt: null,
        merchant: { equals: merchant, mode: 'insensitive' },
      },
    });

    const counts: Record<string, number> = {};
    for (const row of rows) {
      counts[row.categoryId] = row._count._all;
    }
    return counts;
  }
}

function toPersistence(expense: Expense): Prisma.ExpenseUncheckedCreateInput {
  return {
    id: expense.id,
    userId: expense.userId,
    categoryId: expense.categoryId,
    description: expense.description,
    merchant: expense.merchant ?? null,
    amount: expense.amount.value,
    paymentMethod: expense.paymentMethod ?? null,
    occurredAt: expense.occurredAt,
    source: expense.source,
    notes: expense.notes ?? null,
    deletedAt: expense.deletedAt ?? null,
    recurringExpenseId: expense.recurringExpenseId ?? null,
    occurrenceDate: expense.occurrenceDate ?? null,
  };
}

function toDomain(row: PrismaExpense): Expense {
  return Expense.fromPersistence({
    id: row.id,
    userId: row.userId,
    categoryId: row.categoryId,
    description: row.description,
    amount: row.amount,
    occurredAt: row.occurredAt,
    merchant: row.merchant,
    paymentMethod: row.paymentMethod,
    notes: row.notes,
    source: row.source ?? 'unknown',
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
    recurringExpenseId: row.recurringExpenseId,
    occurrenceDate: row.occurrenceDate,
  });
}
