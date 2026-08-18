import { Injectable } from '@nestjs/common';
import { RecurringExpense } from '../../domain/recurring-expense/recurring-expense.entity';
import { RecurringExpenseRepository } from '../../domain/recurring-expense/recurring-expense.repository';
import { PrismaService } from '../prisma/prisma.service';

interface RecurringExpenseRow {
  id: string;
  userId: string;
  categoryId: string;
  description: string;
  merchant: string | null;
  amount: number;
  frequency: string;
  startDate: Date;
  endDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class PrismaRecurringExpenseRepository implements RecurringExpenseRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string, userId: string): Promise<RecurringExpense | null> {
    const row = await this.prisma.recurringExpense.findFirst({ where: { id, userId } });
    return row ? toDomain(row) : null;
  }

  async listByUser(userId: string): Promise<RecurringExpense[]> {
    const rows = await this.prisma.recurringExpense.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(toDomain);
  }

  async save(recurringExpense: RecurringExpense): Promise<RecurringExpense> {
    const row = await this.prisma.recurringExpense.create({ data: toPersistence(recurringExpense) });
    return toDomain(row);
  }

  async update(recurringExpense: RecurringExpense): Promise<RecurringExpense> {
    const row = await this.prisma.recurringExpense.update({
      where: { id: recurringExpense.id },
      data: toPersistence(recurringExpense),
    });
    return toDomain(row);
  }

  async delete(id: string, userId: string): Promise<void> {
    await this.prisma.recurringExpense.deleteMany({ where: { id, userId } });
  }
}

function toPersistence(recurringExpense: RecurringExpense) {
  return {
    id: recurringExpense.id,
    userId: recurringExpense.userId,
    categoryId: recurringExpense.categoryId,
    description: recurringExpense.description,
    merchant: recurringExpense.merchant ?? null,
    amount: recurringExpense.amount.value,
    frequency: recurringExpense.frequency,
    startDate: recurringExpense.startDate,
    endDate: recurringExpense.endDate ?? null,
  };
}

function toDomain(row: RecurringExpenseRow): RecurringExpense {
  return RecurringExpense.fromPersistence({
    id: row.id,
    userId: row.userId,
    categoryId: row.categoryId,
    description: row.description,
    amount: row.amount,
    frequency: row.frequency,
    startDate: row.startDate,
    merchant: row.merchant,
    endDate: row.endDate,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}
