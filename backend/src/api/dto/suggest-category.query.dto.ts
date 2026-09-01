import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class SuggestCategoryQueryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  merchant!: string;
}
