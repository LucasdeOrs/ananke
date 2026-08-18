import { Goal } from './goal.entity';

export interface GoalListFilter {
  month: number;
  year: number;
}

export interface GoalRepository {
  findById(id: string, userId: string): Promise<Goal | null>;
  list(userId: string, filter: GoalListFilter): Promise<Goal[]>;
  save(goal: Goal): Promise<Goal>;
  update(goal: Goal): Promise<Goal>;
  delete(id: string, userId: string): Promise<void>;
}
