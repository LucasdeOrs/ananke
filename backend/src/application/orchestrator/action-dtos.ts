import { IsInt, IsISO8601, IsOptional, IsPositive, IsString, IsUUID, MaxLength } from 'class-validator';

// Small DTOs specific to tool-call parameter shapes (an id merged into the
// same flat object as the rest of the fields, unlike HTTP where the id is a
// route param). Everything else reuses the DTOs already defined in api/dto.

export class UpdateExpenseActionDto {
  @IsUUID()
  expenseId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;

  @IsOptional()
  @IsInt()
  @IsPositive()
  amount?: number;

  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  merchant?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  paymentMethod?: string;

  @IsOptional()
  @IsISO8601()
  occurredAt?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class DeleteExpenseActionDto {
  @IsUUID()
  expenseId!: string;
}

export class UpdateBudgetActionDto {
  @IsUUID()
  budgetId!: string;

  @IsInt()
  @IsPositive()
  limitAmount!: number;
}

export class UpdateCategoryActionDto {
  @IsUUID()
  categoryId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  name?: string;
}

export class DeleteCategoryActionDto {
  @IsUUID()
  categoryId!: string;
}

export class UpdateGoalActionDto {
  @IsUUID()
  goalId!: string;

  @IsInt()
  @IsPositive()
  targetAmount!: number;
}

export class DeleteGoalActionDto {
  @IsUUID()
  goalId!: string;
}

// frequency/startDate deliberately absent — immutable after creation, same
// rule as UpdateRecurringExpenseDto (the HTTP DTO this mirrors).
export class UpdateRecurringExpenseActionDto {
  @IsUUID()
  recurringExpenseId!: string;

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

export class DeleteRecurringExpenseActionDto {
  @IsUUID()
  recurringExpenseId!: string;
}
