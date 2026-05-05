import { Controller, Get, Param, Post } from '@nestjs/common';
import { CandidatesService } from './candidates.service';

/**
 * Public controller for candidate portal access
 * No authentication required - uses secure token
 */
@Controller('portal')
export class CandidatePortalController {
  constructor(private readonly candidatesService: CandidatesService) {}

  @Get(':token')
  getPortal(@Param('token') token: string) {
    return this.candidatesService.findByToken(token);
  }

  @Post(':token/complete')
  completeInterview(@Param('token') token: string) {
    return this.candidatesService.completeInterview(token);
  }
}
