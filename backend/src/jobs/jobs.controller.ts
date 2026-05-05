import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { JobsService } from './jobs.service';
import { CreateJobDto, UpdateJobDto } from './dto';
import { CurrentUser, Roles } from '../common/decorators';
import { RolesGuard } from '../common/guards';
import { Role } from '@prisma/client';

@Controller('jobs')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(Role.RECRUITER, Role.ADMIN)
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Post()
  create(
    @CurrentUser('id') recruiterId: string,
    @Body() createJobDto: CreateJobDto,
  ) {
    return this.jobsService.create(recruiterId, createJobDto);
  }

  @Get()
  findAll(@CurrentUser('id') recruiterId: string) {
    return this.jobsService.findAll(recruiterId);
  }

  @Get(':id')
  findOne(
    @Param('id') id: string,
    @CurrentUser('id') recruiterId: string,
  ) {
    return this.jobsService.findOne(id, recruiterId);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @CurrentUser('id') recruiterId: string,
    @Body() updateJobDto: UpdateJobDto,
  ) {
    return this.jobsService.update(id, recruiterId, updateJobDto);
  }

  @Delete(':id')
  remove(
    @Param('id') id: string,
    @CurrentUser('id') recruiterId: string,
  ) {
    return this.jobsService.remove(id, recruiterId);
  }
}
