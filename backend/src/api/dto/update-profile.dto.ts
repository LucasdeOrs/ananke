import { IsInt, IsOptional, IsString, Length, Min } from 'class-validator';

export class UpdateProfileDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  monthlyIncome?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  investmentGoal?: number;

  @IsOptional()
  @IsString()
  @Length(1, 10)
  currency?: string;

  @IsOptional()
  @IsString()
  @Length(1, 50)
  timezone?: string;
}
