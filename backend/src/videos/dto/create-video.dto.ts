import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsInt,
  Min,
  IsBoolean,
} from 'class-validator';

export class CreateVideoDto {
  @IsString()
  @IsNotEmpty()
  questionId: string;

  @IsInt()
  @Min(1)
  @IsOptional()
  attemptNumber?: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  duration?: number;
}
