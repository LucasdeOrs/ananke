// Mirrors GET/POST/PUT/DELETE /api/v1/goals (Phase 3.3 — CRUD only).
// Deliberately minimal: no progress, no projectedCompletion — nothing is
// calculated here or by the backend in this phase. `type` is a free-form
// string with no taxonomy (no enum, no closed list).
export interface Goal {
  id: string;
  type: string;
  targetAmount: number;
  planningMonth: number;
  planningYear: number;
}

export interface GoalListResult {
  goals: Goal[];
}

export interface CreateGoalRequest {
  type: string;
  targetAmount: number;
  planningMonth?: number;
  planningYear?: number;
}

// Only targetAmount is updatable — type/planningMonth/planningYear are
// immutable after creation (approved Phase 3.3 decision).
export interface UpdateGoalRequest {
  targetAmount: number;
}
