import { Module } from '@nestjs/common';
import { CandidatesService } from './candidates.service';
import { CandidatesController } from './candidates.controller';
import { CandidatePortalController } from './candidate-portal.controller';

@Module({
  controllers: [CandidatesController, CandidatePortalController],
  providers: [CandidatesService],
  exports: [CandidatesService],
})
export class CandidatesModule {}
