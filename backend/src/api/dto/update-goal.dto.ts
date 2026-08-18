import { IsInt, IsPositive } from 'class-validator';

// Only targetAmount is updatable — type/planningMonth/planningYear are
// immutable after creation (approved Phase 3.3 decision), same convention
// as UpdateBudgetDto only accepting limitAmount.
export class UpdateGoalDto {
  @IsInt()
  @IsPositive()
  targetAmount!: number;
}
