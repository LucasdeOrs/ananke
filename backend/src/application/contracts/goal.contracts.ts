import { Goal } from '../../domain/goal/goal.entity';

// Phase 3.3 — CRUD only. No progress/projectedCompletion (approved
// decision: not calculated in this phase, no integration with
// ProjectionService/Recommendations/Expenses/Budgets).
export interface GoalView {
  id: string;
  type: string;
  targetAmount: number;
  planningMonth: number;
  planningYear: number;
}

export interface ListGoalsResult {
  goals: GoalView[];
}

export interface CreateGoalRequest {
  type: string;
  targetAmount: number;
  planningMonth?: number;
  planningYear?: number;
}

export interface UpdateGoalRequest {
  targetAmount: number;
}

export function toGoalView(goal: Goal): GoalView {
  return {
    id: goal.id,
    type: goal.type,
    targetAmount: goal.targetAmount.value,
    planningMonth: goal.planningMonth,
    planningYear: goal.planningYear,
  };
}
