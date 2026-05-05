import { PartialType } from '@nestjs/mapped-types';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { CreateCandidateDto } from './create-candidate.dto';
import { CandidateStatus } from '@prisma/client';

export class UpdateCandidateDto extends PartialType(CreateCandidateDto) {
  @IsEnum(CandidateStatus)
  @IsOptional()
  status?: CandidateStatus;

  @IsString()
  @IsOptional()
  statusNote?: string;
}
