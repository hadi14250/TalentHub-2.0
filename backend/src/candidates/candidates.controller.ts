import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Query,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CandidatesService } from './candidates.service';
import {
  CreateCandidateDto,
  UpdateCandidateDto,
  BulkCreateCandidatesDto,
  FilterCandidatesDto,
} from './dto';
import { CurrentUser, Roles } from '../common/decorators';
import { RolesGuard } from '../common/guards';
import { Role } from '@prisma/client';

@Controller('jobs/:jobId/candidates')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(Role.RECRUITER, Role.ADMIN)
export class CandidatesController {
  constructor(private readonly candidatesService: CandidatesService) {}

  @Post()
  create(
    @Param('jobId') jobId: string,
    @CurrentUser('id') recruiterId: string,
    @Body() createCandidateDto: CreateCandidateDto,
  ) {
    return this.candidatesService.create(jobId, recruiterId, createCandidateDto);
  }

  @Post('bulk')
  bulkCreate(
    @Param('jobId') jobId: string,
    @CurrentUser('id') recruiterId: string,
    @Body() bulkCreateDto: BulkCreateCandidatesDto,
  ) {
    return this.candidatesService.bulkCreate(jobId, recruiterId, bulkCreateDto);
  }

  @Get()
  findAll(
    @Param('jobId') jobId: string,
    @CurrentUser('id') recruiterId: string,
    @Query() filter: FilterCandidatesDto,
  ) {
    return this.candidatesService.findAllByJob(jobId, recruiterId, filter);
  }

  @Get(':id')
  findOne(
    @Param('id') id: string,
    @CurrentUser('id') recruiterId: string,
  ) {
    return this.candidatesService.findOne(id, recruiterId);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @CurrentUser('id') recruiterId: string,
    @Body() updateCandidateDto: UpdateCandidateDto,
  ) {
    return this.candidatesService.update(id, recruiterId, updateCandidateDto);
  }

  @Delete(':id')
  remove(
    @Param('id') id: string,
    @CurrentUser('id') recruiterId: string,
  ) {
    return this.candidatesService.remove(id, recruiterId);
  }

  @Post(':id/send-invitation')
  sendInvitation(
    @Param('id') id: string,
    @CurrentUser('id') recruiterId: string,
  ) {
    return this.candidatesService.sendInvitation(id, recruiterId);
  }

  @Get(':id/next')
  getNext(
    @Param('jobId') jobId: string,
    @Param('id') id: string,
    @CurrentUser('id') recruiterId: string,
  ) {
    return this.candidatesService.getNextCandidate(id, jobId, recruiterId);
  }

  @Get(':id/previous')
  getPrevious(
    @Param('jobId') jobId: string,
    @Param('id') id: string,
    @CurrentUser('id') recruiterId: string,
  ) {
    return this.candidatesService.getPreviousCandidate(id, jobId, recruiterId);
  }
}
