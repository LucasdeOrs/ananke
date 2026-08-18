import { Inject, Injectable } from '@nestjs/common';
import { Goal } from '../../domain/goal/goal.entity';
import { GoalRepository } from '../../domain/goal/goal.repository';
import { DomainException } from '../../domain/shared/domain-exception';
import { GOAL_REPOSITORY } from '../../infrastructure/persistence/tokens';
import { CreateGoalRequest } from '../contracts/goal.contracts';

// Financial Core surface for Goals. Phase 3.3 — CRUD only, no progress/
// projectedCompletion, no integration with any other service.
@Injectable()
export class GoalService {
  constructor(@Inject(GOAL_REPOSITORY) private readonly goals: GoalRepository) {}

  async list(userId: string, month?: number, year?: number): Promise<Goal[]> {
    const { month: resolvedMonth, year: resolvedYear } = resolvePeriod(month, year);
    return this.goals.list(userId, { month: resolvedMonth, year: resolvedYear });
  }

  async create(userId: string, request: CreateGoalRequest): Promise<Goal> {
    const { month, year } = resolvePeriod(request.planningMonth, request.planningYear);

    const goal = Goal.register({
      userId,
      type: request.type,
      targetAmount: request.targetAmount,
      planningMonth: month,
      planningYear: year,
    });

    return this.goals.save(goal);
  }

  async updateTargetAmount(userId: string, goalId: string, targetAmount: number): Promise<Goal> {
    const goal = await this.getOrThrow(userId, goalId);
    goal.updateTargetAmount(targetAmount);
    return this.goals.update(goal);
  }

  async delete(userId: string, goalId: string): Promise<void> {
    await this.getOrThrow(userId, goalId);
    await this.goals.delete(goalId, userId);
  }

  private async getOrThrow(userId: string, goalId: string): Promise<Goal> {
    const goal = await this.goals.findById(goalId, userId);
    if (!goal) {
      throw new DomainException({ code: 'GOAL_NOT_FOUND', message: 'Goal not found.', field: 'goalId' });
    }
    return goal;
  }
}

function resolvePeriod(month?: number, year?: number): { month: number; year: number } {
  const now = new Date();
  return {
    month: month ?? now.getUTCMonth() + 1,
    year: year ?? now.getUTCFullYear(),
  };
}
