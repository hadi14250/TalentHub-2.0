import {
  IsString,
  IsOptional,
  IsInt,
  Min,
  Max,
  IsNotEmpty,
  IsUUID,
} from 'class-validator';

export class CreateReviewDto {
  @IsString()
  @IsNotEmpty()
  videoId: string;

  @IsInt()
  @Min(1)
  @Max(5)
  @IsOptional()
  rating?: number;

  @IsString()
  @IsOptional()
  comment?: string;

  @IsUUID()
  @IsOptional()
  parentId?: string; // For replies
}
