import { IsInt, IsNotEmpty, IsOptional, IsPositive, IsString, Max, MaxLength, Min } from 'class-validator';

export class CreateGoalDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  type!: string;

  @IsInt()
  @IsPositive()
  targetAmount!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  planningMonth?: number;

  @IsOptional()
  @IsInt()
  planningYear?: number;
}
