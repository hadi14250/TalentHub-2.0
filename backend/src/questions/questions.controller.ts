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
import { QuestionsService } from './questions.service';
import {
  CreateQuestionDto,
  UpdateQuestionDto,
  BulkCreateQuestionsDto,
  ReorderQuestionsDto,
} from './dto';
import { CurrentUser, Roles } from '../common/decorators';
import { RolesGuard } from '../common/guards';
import { Role } from '@prisma/client';

@Controller('jobs/:jobId/questions')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(Role.RECRUITER, Role.ADMIN)
export class QuestionsController {
  constructor(private readonly questionsService: QuestionsService) {}

  @Post()
  create(
    @Param('jobId') jobId: string,
    @CurrentUser('id') recruiterId: string,
    @Body() createQuestionDto: CreateQuestionDto,
  ) {
    return this.questionsService.create(jobId, recruiterId, createQuestionDto);
  }

  @Post('bulk')
  bulkCreate(
    @Param('jobId') jobId: string,
    @CurrentUser('id') recruiterId: string,
    @Body() bulkCreateDto: BulkCreateQuestionsDto,
  ) {
    return this.questionsService.bulkCreate(jobId, recruiterId, bulkCreateDto);
  }

  @Get()
  findAll(
    @Param('jobId') jobId: string,
    @CurrentUser('id') recruiterId: string,
  ) {
    return this.questionsService.findAllByJob(jobId, recruiterId);
  }

  @Patch('reorder')
  reorder(
    @Param('jobId') jobId: string,
    @CurrentUser('id') recruiterId: string,
    @Body() reorderDto: ReorderQuestionsDto,
  ) {
    return this.questionsService.reorder(jobId, recruiterId, reorderDto);
  }

  @Get(':id')
  findOne(
    @Param('id') id: string,
    @CurrentUser('id') recruiterId: string,
  ) {
    return this.questionsService.findOne(id, recruiterId);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @CurrentUser('id') recruiterId: string,
    @Body() updateQuestionDto: UpdateQuestionDto,
  ) {
    return this.questionsService.update(id, recruiterId, updateQuestionDto);
  }

  @Delete(':id')
  remove(
    @Param('id') id: string,
    @CurrentUser('id') recruiterId: string,
  ) {
    return this.questionsService.remove(id, recruiterId);
  }
}
