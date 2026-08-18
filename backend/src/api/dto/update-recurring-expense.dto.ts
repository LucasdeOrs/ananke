import { IsInt, IsISO8601, IsOptional, IsPositive, IsString, IsUUID, MaxLength } from 'class-validator';

// frequency/startDate are immutable after creation (approved Phase 3.4
// decision) — never accepted here, same convention as UpdateGoalDto only
// accepting the mutable field.
export class UpdateRecurringExpenseDto {
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;

  @IsOptional()
  @IsInt()
  @IsPositive()
  amount?: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  merchant?: string;

  @IsOptional()
  @IsISO8601()
  endDate?: string;
}
