import { IsInt, IsOptional, IsPositive, IsUUID, Max, Min } from 'class-validator';

export class CreateBudgetDto {
  @IsUUID()
  categoryId!: string;

  @IsInt()
  @IsPositive()
  limitAmount!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  planningMonth?: number;

  @IsOptional()
  @IsInt()
  planningYear?: number;
}
