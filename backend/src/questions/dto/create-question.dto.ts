import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsInt,
  Min,
  Max,
} from 'class-validator';

export class CreateQuestionDto {
  @IsString()
  @IsNotEmpty()
  questionText: string;

  @IsString()
  @IsOptional()
  extraDetails?: string;

  @IsInt()
  @Min(30)
  @Max(300)
  @IsOptional()
  maxRecordingTime?: number; // in seconds, default 120

  @IsInt()
  @Min(0)
  @Max(120)
  @IsOptional()
  thinkingTime?: number; // in seconds, default 30

  @IsInt()
  @Min(1)
  @Max(5)
  @IsOptional()
  maxRetakes?: number; // default 1

  @IsInt()
  @Min(0)
  @IsOptional()
  orderIndex?: number;
}
