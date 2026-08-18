import { Budget } from './budget.entity';

export interface BudgetListFilter {
  month: number;
  year: number;
  categoryId?: string;
}

export interface BudgetRepository {
  save(budget: Budget): Promise<Budget>;
  update(budget: Budget): Promise<Budget>;
  findById(id: string, userId: string): Promise<Budget | null>;
  findByCategoryAndPeriod(userId: string, categoryId: string, month: number, year: number): Promise<Budget | null>;
  list(userId: string, filter: BudgetListFilter): Promise<Budget[]>;
}
