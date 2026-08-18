import { Injectable } from '@nestjs/common';
import { GoalService } from '../services/goal.service';
import { CreateGoalRequest, GoalView, ListGoalsResult, toGoalView } from '../contracts/goal.contracts';

// Orchestration only — surface for the future AI Layer and the frontend.
// Phase 3.3 — full CRUD, all business rules live in GoalService, not here.
@Injectable()
export class GoalManagementCapability {
  constructor(private readonly goalService: GoalService) {}

  async list(userId: string, month?: number, year?: number): Promise<ListGoalsResult> {
    const goals = await this.goalService.list(userId, month, year);
    return { goals: goals.map(toGoalView) };
  }

  async create(userId: string, request: CreateGoalRequest): Promise<GoalView> {
    const goal = await this.goalService.create(userId, request);
    return toGoalView(goal);
  }

  async update(userId: string, goalId: string, targetAmount: number): Promise<GoalView> {
    const goal = await this.goalService.updateTargetAmount(userId, goalId, targetAmount);
    return toGoalView(goal);
  }

  async delete(userId: string, goalId: string): Promise<void> {
    await this.goalService.delete(userId, goalId);
  }
}
