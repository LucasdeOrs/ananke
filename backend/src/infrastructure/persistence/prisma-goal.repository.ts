import { Injectable } from '@nestjs/common';
import { Goal } from '../../domain/goal/goal.entity';
import { GoalListFilter, GoalRepository } from '../../domain/goal/goal.repository';
import { PrismaService } from '../prisma/prisma.service';

interface GoalRow {
  id: string;
  userId: string;
  type: string;
  targetAmount: number;
  planningMonth: number;
  planningYear: number;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class PrismaGoalRepository implements GoalRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string, userId: string): Promise<Goal | null> {
    const row = await this.prisma.goal.findFirst({ where: { id, userId } });
    return row ? toDomain(row) : null;
  }

  async list(userId: string, filter: GoalListFilter): Promise<Goal[]> {
    const rows = await this.prisma.goal.findMany({
      where: { userId, planningMonth: filter.month, planningYear: filter.year },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(toDomain);
  }

  async save(goal: Goal): Promise<Goal> {
    const row = await this.prisma.goal.create({
      data: {
        id: goal.id,
        userId: goal.userId,
        type: goal.type,
        targetAmount: goal.targetAmount.value,
        planningMonth: goal.planningMonth,
        planningYear: goal.planningYear,
      },
    });
    return toDomain(row);
  }

  async update(goal: Goal): Promise<Goal> {
    const row = await this.prisma.goal.update({
      where: { id: goal.id },
      data: { targetAmount: goal.targetAmount.value },
    });
    return toDomain(row);
  }

  async delete(id: string, userId: string): Promise<void> {
    await this.prisma.goal.deleteMany({ where: { id, userId } });
  }
}

function toDomain(row: GoalRow): Goal {
  return Goal.fromPersistence({
    id: row.id,
    userId: row.userId,
    type: row.type,
    targetAmount: row.targetAmount,
    planningMonth: row.planningMonth,
    planningYear: row.planningYear,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}
