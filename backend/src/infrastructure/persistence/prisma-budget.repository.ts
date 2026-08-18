import { Injectable } from '@nestjs/common';
import { Budget as PrismaBudget, Prisma } from '@prisma/client';
import { Budget } from '../../domain/budget/budget.entity';
import { BudgetListFilter, BudgetRepository } from '../../domain/budget/budget.repository';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PrismaBudgetRepository implements BudgetRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(budget: Budget): Promise<Budget> {
    const row = await this.prisma.budget.create({ data: toPersistence(budget) });
    return toDomain(row);
  }

  async update(budget: Budget): Promise<Budget> {
    const row = await this.prisma.budget.update({
      where: { id: budget.id },
      data: { limitAmount: budget.limitAmount.value },
    });
    return toDomain(row);
  }

  async findById(id: string, userId: string): Promise<Budget | null> {
    const row = await this.prisma.budget.findFirst({ where: { id, userId } });
    return row ? toDomain(row) : null;
  }

  async findByCategoryAndPeriod(userId: string, categoryId: string, month: number, year: number): Promise<Budget | null> {
    const row = await this.prisma.budget.findUnique({
      where: {
        userId_categoryId_planningMonth_planningYear: {
          userId,
          categoryId,
          planningMonth: month,
          planningYear: year,
        },
      },
    });
    return row ? toDomain(row) : null;
  }

  async list(userId: string, filter: BudgetListFilter): Promise<Budget[]> {
    const where: Prisma.BudgetWhereInput = {
      userId,
      planningMonth: filter.month,
      planningYear: filter.year,
    };
    if (filter.categoryId) {
      where.categoryId = filter.categoryId;
    }

    const rows = await this.prisma.budget.findMany({ where, orderBy: { createdAt: 'asc' } });
    return rows.map(toDomain);
  }
}

function toPersistence(budget: Budget): Prisma.BudgetUncheckedCreateInput {
  return {
    id: budget.id,
    userId: budget.userId,
    categoryId: budget.categoryId,
    planningMonth: budget.planningMonth,
    planningYear: budget.planningYear,
    limitAmount: budget.limitAmount.value,
  };
}

function toDomain(row: PrismaBudget): Budget {
  return Budget.fromPersistence({
    id: row.id,
    userId: row.userId,
    categoryId: row.categoryId,
    planningMonth: row.planningMonth,
    planningYear: row.planningYear,
    limitAmount: row.limitAmount,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}
