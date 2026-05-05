import { IsEnum, IsOptional, IsString } from 'class-validator';
import { CandidateStatus } from '@prisma/client';

export class FilterCandidatesDto {
  @IsEnum(CandidateStatus)
  @IsOptional()
  status?: CandidateStatus;

  @IsString()
  @IsOptional()
  search?: string;
}
