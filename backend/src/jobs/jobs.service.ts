import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateJobDto, UpdateJobDto } from './dto';
import { CandidateStatus } from '@prisma/client';

@Injectable()
export class JobsService {
  constructor(private prisma: PrismaService) {}

  async create(recruiterId: string, createJobDto: CreateJobDto) {
    return this.prisma.job.create({
      data: {
        ...createJobDto,
        recruiterId,
      },
      include: {
        questions: true,
        _count: {
          select: { candidates: true },
        },
      },
    });
  }

  async findAll(recruiterId: string) {
    return this.prisma.job.findMany({
      where: { recruiterId },
      include: {
        _count: {
          select: {
            questions: true,
            candidates: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, recruiterId: string) {
    const job = await this.prisma.job.findUnique({
      where: { id },
      include: {
        questions: {
          orderBy: { orderIndex: 'asc' },
        },
        candidates: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            status: true,
            createdAt: true,
          },
        },
        _count: {
          select: { candidates: true },
        },
      },
    });

    if (!job) {
      throw new NotFoundException('Job not found');
    }

    if (job.recruiterId !== recruiterId) {
      throw new ForbiddenException('Access denied');
    }

    // Calculate candidate counts by status
    const candidateCounts = await this.getCandidateCountsByStatus(id);

    return {
      ...job,
      candidateCounts,
    };
  }

  async update(id: string, recruiterId: string, updateJobDto: UpdateJobDto) {
    const job = await this.prisma.job.findUnique({
      where: { id },
    });

    if (!job) {
      throw new NotFoundException('Job not found');
    }

    if (job.recruiterId !== recruiterId) {
      throw new ForbiddenException('Access denied');
    }

    return this.prisma.job.update({
      where: { id },
      data: updateJobDto,
      include: {
        questions: {
          orderBy: { orderIndex: 'asc' },
        },
      },
    });
  }

  async remove(id: string, recruiterId: string) {
    const job = await this.prisma.job.findUnique({
      where: { id },
    });

    if (!job) {
      throw new NotFoundException('Job not found');
    }

    if (job.recruiterId !== recruiterId) {
      throw new ForbiddenException('Access denied');
    }

    await this.prisma.job.delete({ where: { id } });

    return { message: 'Job deleted successfully' };
  }

  private async getCandidateCountsByStatus(jobId: string) {
    const statuses = Object.values(CandidateStatus);
    const counts: Record<string, number> = {};

    for (const status of statuses) {
      counts[status] = await this.prisma.candidate.count({
        where: { jobId, status },
      });
    }

    counts.ALL = await this.prisma.candidate.count({
      where: { jobId },
    });

    return counts;
  }
}
