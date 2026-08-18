import { IsIn, IsInt, IsISO8601, IsOptional, IsPositive, IsString, IsUUID, MaxLength } from 'class-validator';
import { SUPPORTED_FREQUENCIES } from '../../domain/recurring-expense/recurring-expense.entity';

export class CreateRecurringExpenseDto {
  @IsUUID()
  categoryId!: string;

  @IsString()
  @MaxLength(255)
  description!: string;

  @IsInt()
  @IsPositive()
  amount!: number;

  @IsIn(SUPPORTED_FREQUENCIES)
  frequency!: string;

  @IsISO8601()
  startDate!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  merchant?: string;

  @IsOptional()
  @IsISO8601()
  endDate?: string;
}
