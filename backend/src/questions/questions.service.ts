import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateQuestionDto,
  UpdateQuestionDto,
  BulkCreateQuestionsDto,
  ReorderQuestionsDto,
} from './dto';

@Injectable()
export class QuestionsService {
  constructor(private prisma: PrismaService) {}

  async create(
    jobId: string,
    recruiterId: string,
    createQuestionDto: CreateQuestionDto,
  ) {
    await this.verifyJobOwnership(jobId, recruiterId);

    // Get the next order index
    const maxOrder = await this.prisma.question.aggregate({
      where: { jobId },
      _max: { orderIndex: true },
    });

    const orderIndex = createQuestionDto.orderIndex ?? (maxOrder._max.orderIndex ?? -1) + 1;

    return this.prisma.question.create({
      data: {
        ...createQuestionDto,
        orderIndex,
        jobId,
      },
    });
  }

  async bulkCreate(
    jobId: string,
    recruiterId: string,
    bulkCreateDto: BulkCreateQuestionsDto,
  ) {
    await this.verifyJobOwnership(jobId, recruiterId);

    const questions = await Promise.all(
      bulkCreateDto.questions.map((question, index) =>
        this.prisma.question.create({
          data: {
            ...question,
            orderIndex: question.orderIndex ?? index,
            jobId,
          },
        }),
      ),
    );

    return questions;
  }

  async findAllByJob(jobId: string, recruiterId: string) {
    await this.verifyJobOwnership(jobId, recruiterId);

    return this.prisma.question.findMany({
      where: { jobId },
      orderBy: { orderIndex: 'asc' },
    });
  }

  async findOne(id: string, recruiterId: string) {
    const question = await this.prisma.question.findUnique({
      where: { id },
      include: { job: true },
    });

    if (!question) {
      throw new NotFoundException('Question not found');
    }

    if (question.job.recruiterId !== recruiterId) {
      throw new ForbiddenException('Access denied');
    }

    return question;
  }

  async update(
    id: string,
    recruiterId: string,
    updateQuestionDto: UpdateQuestionDto,
  ) {
    const question = await this.prisma.question.findUnique({
      where: { id },
      include: { job: true },
    });

    if (!question) {
      throw new NotFoundException('Question not found');
    }

    if (question.job.recruiterId !== recruiterId) {
      throw new ForbiddenException('Access denied');
    }

    return this.prisma.question.update({
      where: { id },
      data: updateQuestionDto,
    });
  }

  async remove(id: string, recruiterId: string) {
    const question = await this.prisma.question.findUnique({
      where: { id },
      include: { job: true },
    });

    if (!question) {
      throw new NotFoundException('Question not found');
    }

    if (question.job.recruiterId !== recruiterId) {
      throw new ForbiddenException('Access denied');
    }

    await this.prisma.question.delete({ where: { id } });

    return { message: 'Question deleted successfully' };
  }

  async reorder(
    jobId: string,
    recruiterId: string,
    reorderDto: ReorderQuestionsDto,
  ) {
    await this.verifyJobOwnership(jobId, recruiterId);

    const updates = reorderDto.questionIds.map((questionId, index) =>
      this.prisma.question.update({
        where: { id: questionId },
        data: { orderIndex: index },
      }),
    );

    await this.prisma.$transaction(updates);

    return this.findAllByJob(jobId, recruiterId);
  }

  private async verifyJobOwnership(jobId: string, recruiterId: string) {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
    });

    if (!job) {
      throw new NotFoundException('Job not found');
    }

    if (job.recruiterId !== recruiterId) {
      throw new ForbiddenException('Access denied');
    }

    return job;
  }
}
