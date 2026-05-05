import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateCandidateDto,
  UpdateCandidateDto,
  BulkCreateCandidatesDto,
  FilterCandidatesDto,
} from './dto';
import { CandidateStatus, InvitationStatus } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class CandidatesService {
  constructor(private prisma: PrismaService) {}

  async create(
    jobId: string,
    recruiterId: string,
    createCandidateDto: CreateCandidateDto,
  ) {
    await this.verifyJobOwnership(jobId, recruiterId);

    // Check if candidate already exists for this job
    const existing = await this.prisma.candidate.findUnique({
      where: {
        email_jobId: {
          email: createCandidateDto.email,
          jobId,
        },
      },
    });

    if (existing) {
      throw new ConflictException(
        'Candidate with this email already exists for this job',
      );
    }

    // Create candidate with invitation
    const candidate = await this.prisma.candidate.create({
      data: {
        ...createCandidateDto,
        jobId,
        invitation: {
          create: {
            token: uuidv4(),
          },
        },
        statusHistory: {
          create: {
            toStatus: CandidateStatus.PENDING,
          },
        },
      },
      include: {
        invitation: true,
      },
    });

    return candidate;
  }

  async bulkCreate(
    jobId: string,
    recruiterId: string,
    bulkCreateDto: BulkCreateCandidatesDto,
  ) {
    await this.verifyJobOwnership(jobId, recruiterId);

    const results = {
      created: [] as any[],
      duplicates: [] as string[],
    };

    for (const candidateDto of bulkCreateDto.candidates) {
      try {
        const candidate = await this.create(jobId, recruiterId, candidateDto);
        results.created.push(candidate);
      } catch (error) {
        if (error instanceof ConflictException) {
          results.duplicates.push(candidateDto.email);
        } else {
          throw error;
        }
      }
    }

    return results;
  }

  async findAllByJob(
    jobId: string,
    recruiterId: string,
    filter?: FilterCandidatesDto,
  ) {
    await this.verifyJobOwnership(jobId, recruiterId);

    const where: any = { jobId };

    if (filter?.status) {
      where.status = filter.status;
    }

    if (filter?.search) {
      where.OR = [
        { firstName: { contains: filter.search, mode: 'insensitive' } },
        { lastName: { contains: filter.search, mode: 'insensitive' } },
        { email: { contains: filter.search, mode: 'insensitive' } },
      ];
    }

    return this.prisma.candidate.findMany({
      where,
      include: {
        invitation: {
          select: {
            status: true,
            sentAt: true,
            completedAt: true,
          },
        },
        _count: {
          select: { videos: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, recruiterId: string) {
    const candidate = await this.prisma.candidate.findUnique({
      where: { id },
      include: {
        job: {
          include: {
            questions: {
              orderBy: { orderIndex: 'asc' },
            },
          },
        },
        invitation: true,
        videos: {
          where: { isSelected: true },
          include: {
            question: true,
            reviews: true,
          },
        },
        statusHistory: {
          orderBy: { changedAt: 'desc' },
        },
      },
    });

    if (!candidate) {
      throw new NotFoundException('Candidate not found');
    }

    if (candidate.job.recruiterId !== recruiterId) {
      throw new ForbiddenException('Access denied');
    }

    return candidate;
  }

  async update(
    id: string,
    recruiterId: string,
    updateCandidateDto: UpdateCandidateDto,
  ) {
    const candidate = await this.prisma.candidate.findUnique({
      where: { id },
      include: { job: true },
    });

    if (!candidate) {
      throw new NotFoundException('Candidate not found');
    }

    if (candidate.job.recruiterId !== recruiterId) {
      throw new ForbiddenException('Access denied');
    }

    const { statusNote, ...updateData } = updateCandidateDto;

    // If status is changing, add to history
    if (updateData.status && updateData.status !== candidate.status) {
      await this.prisma.candidateStatusHistory.create({
        data: {
          candidateId: id,
          fromStatus: candidate.status,
          toStatus: updateData.status,
          notes: statusNote,
        },
      });
    }

    return this.prisma.candidate.update({
      where: { id },
      data: updateData,
      include: {
        invitation: true,
      },
    });
  }

  async remove(id: string, recruiterId: string) {
    const candidate = await this.prisma.candidate.findUnique({
      where: { id },
      include: { job: true },
    });

    if (!candidate) {
      throw new NotFoundException('Candidate not found');
    }

    if (candidate.job.recruiterId !== recruiterId) {
      throw new ForbiddenException('Access denied');
    }

    await this.prisma.candidate.delete({ where: { id } });

    return { message: 'Candidate deleted successfully' };
  }

  async sendInvitation(id: string, recruiterId: string) {
    const candidate = await this.findOne(id, recruiterId);

    // Update invitation status
    await this.prisma.candidateInvitation.update({
      where: { candidateId: id },
      data: {
        status: InvitationStatus.SENT,
        sentAt: new Date(),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
      },
    });

    // TODO: Actually send email (mocked for now)
    console.log(
      `[MOCK EMAIL] Invitation sent to ${candidate.email} with token: ${candidate.invitation?.token}`,
    );

    return { message: 'Invitation sent successfully' };
  }

  async getNextCandidate(id: string, jobId: string, recruiterId: string) {
    await this.verifyJobOwnership(jobId, recruiterId);

    const current = await this.prisma.candidate.findUnique({
      where: { id },
      select: { createdAt: true },
    });

    if (!current) {
      throw new NotFoundException('Candidate not found');
    }

    return this.prisma.candidate.findFirst({
      where: {
        jobId,
        createdAt: { lt: current.createdAt },
      },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });
  }

  async getPreviousCandidate(id: string, jobId: string, recruiterId: string) {
    await this.verifyJobOwnership(jobId, recruiterId);

    const current = await this.prisma.candidate.findUnique({
      where: { id },
      select: { createdAt: true },
    });

    if (!current) {
      throw new NotFoundException('Candidate not found');
    }

    return this.prisma.candidate.findFirst({
      where: {
        jobId,
        createdAt: { gt: current.createdAt },
      },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
  }

  // ============================================
  // CANDIDATE PORTAL (Token-based access)
  // ============================================

  async findByToken(token: string) {
    const invitation = await this.prisma.candidateInvitation.findUnique({
      where: { token },
      include: {
        candidate: {
          include: {
            job: {
              include: {
                questions: {
                  orderBy: { orderIndex: 'asc' },
                },
              },
            },
            videos: true,
          },
        },
      },
    });

    if (!invitation) {
      throw new NotFoundException('Invalid invitation link');
    }

    if (invitation.status === InvitationStatus.EXPIRED) {
      throw new ForbiddenException('Invitation has expired');
    }

    if (invitation.status === InvitationStatus.COMPLETED) {
      throw new ForbiddenException('This interview has already been completed');
    }

    // Mark as opened if first time
    if (invitation.status === InvitationStatus.SENT || invitation.status === InvitationStatus.PENDING) {
      await this.prisma.candidateInvitation.update({
        where: { id: invitation.id },
        data: {
          status: InvitationStatus.OPENED,
          openedAt: new Date(),
        },
      });
    }

    return {
      candidate: {
        ...invitation.candidate,
        job: invitation.candidate.job,
      },
      invitation: {
        id: invitation.id,
        token: invitation.token,
        status: invitation.status,
        sentAt: invitation.sentAt,
        openedAt: invitation.openedAt,
        completedAt: invitation.completedAt,
        expiresAt: invitation.expiresAt,
        candidateId: invitation.candidateId,
      },
      videos: invitation.candidate.videos,
    };
  }

  async completeInterview(token: string) {
    const invitation = await this.prisma.candidateInvitation.findUnique({
      where: { token },
    });

    if (!invitation) {
      throw new NotFoundException('Invalid invitation link');
    }

    await this.prisma.candidateInvitation.update({
      where: { id: invitation.id },
      data: {
        status: InvitationStatus.COMPLETED,
        completedAt: new Date(),
      },
    });

    return { message: 'Interview completed successfully' };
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
