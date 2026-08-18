import { IsInt, IsISO8601, IsOptional, IsPositive, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateExpenseDto {
  @IsString()
  @MaxLength(255)
  description!: string;

  @IsInt()
  @IsPositive()
  amount!: number;

  @IsUUID()
  categoryId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  merchant?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  paymentMethod?: string;

  @IsISO8601()
  occurredAt!: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
