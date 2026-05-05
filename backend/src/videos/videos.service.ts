import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateVideoDto, SelectVideoDto } from './dto';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class VideosService {
  private readonly uploadDir: string;

  constructor(private prisma: PrismaService) {
    // Use absolute path for uploads directory
    this.uploadDir = path.resolve(process.env.UPLOAD_DIR || './uploads');
    this.ensureUploadDir();
  }

  private ensureUploadDir() {
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }

  /**
   * Upload video for candidate portal (token-based)
   */
  async uploadForCandidate(
    token: string,
    file: Express.Multer.File,
    createVideoDto: CreateVideoDto,
  ) {
    // Log upload details for debugging
    console.log('Video upload:', {
      originalname: file.originalname,
      mimetype: file.mimetype,
      size: file.size,
      path: file.path,
    });

    // Validate token and get candidate
    const invitation = await this.prisma.candidateInvitation.findUnique({
      where: { token },
      include: {
        candidate: {
          include: {
            job: {
              include: {
                questions: true,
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

    if (invitation.status === 'EXPIRED' || invitation.status === 'COMPLETED') {
      throw new ForbiddenException('Interview is no longer available');
    }

    const candidate = invitation.candidate;
    const question = candidate.job.questions.find(
      (q) => q.id === createVideoDto.questionId,
    );

    if (!question) {
      throw new NotFoundException('Question not found');
    }

    // Count existing attempts for this question
    const existingAttempts = candidate.videos.filter(
      (v) => v.questionId === createVideoDto.questionId,
    ).length;

    if (existingAttempts >= question.maxRetakes) {
      throw new BadRequestException(
        `Maximum retakes (${question.maxRetakes}) reached for this question`,
      );
    }

    // Create video record
    const video = await this.prisma.candidateVideo.create({
      data: {
        candidateId: candidate.id,
        questionId: createVideoDto.questionId,
        filePath: file.path,
        fileName: file.filename,
        mimeType: file.mimetype,
        fileSize: file.size,
        duration: createVideoDto.duration,
        attemptNumber: existingAttempts + 1,
        isSelected: existingAttempts === 0, // First attempt is selected by default
      },
    });

    return video;
  }

  /**
   * Select a video for a question (candidate portal)
   */
  async selectVideo(token: string, selectVideoDto: SelectVideoDto) {
    const invitation = await this.prisma.candidateInvitation.findUnique({
      where: { token },
      include: {
        candidate: true,
      },
    });

    if (!invitation) {
      throw new NotFoundException('Invalid invitation link');
    }

    const video = await this.prisma.candidateVideo.findUnique({
      where: { id: selectVideoDto.videoId },
    });

    if (!video || video.candidateId !== invitation.candidate.id) {
      throw new NotFoundException('Video not found');
    }

    // Unselect all videos for this question
    await this.prisma.candidateVideo.updateMany({
      where: {
        candidateId: invitation.candidate.id,
        questionId: video.questionId,
      },
      data: { isSelected: false },
    });

    // Select the chosen video
    return this.prisma.candidateVideo.update({
      where: { id: selectVideoDto.videoId },
      data: { isSelected: true },
    });
  }

  /**
   * Get videos for a question (candidate portal)
   */
  async getVideosForQuestion(token: string, questionId: string) {
    const invitation = await this.prisma.candidateInvitation.findUnique({
      where: { token },
      include: {
        candidate: true,
      },
    });

    if (!invitation) {
      throw new NotFoundException('Invalid invitation link');
    }

    return this.prisma.candidateVideo.findMany({
      where: {
        candidateId: invitation.candidate.id,
        questionId,
      },
      orderBy: { attemptNumber: 'asc' },
    });
  }

  /**
   * Get video by ID for recruiter
   */
  async findOne(id: string, recruiterId: string) {
    const video = await this.prisma.candidateVideo.findUnique({
      where: { id },
      include: {
        candidate: {
          include: {
            job: true,
          },
        },
        question: true,
        reviews: {
          include: {
            reviewer: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
          },
        },
      },
    });

    if (!video) {
      throw new NotFoundException('Video not found');
    }

    if (video.candidate.job.recruiterId !== recruiterId) {
      throw new ForbiddenException('Access denied');
    }

    return video;
  }

  /**
   * Get all videos for a candidate (recruiter view)
   */
  async findAllForCandidate(candidateId: string, recruiterId: string) {
    const candidate = await this.prisma.candidate.findUnique({
      where: { id: candidateId },
      include: { job: true },
    });

    if (!candidate) {
      throw new NotFoundException('Candidate not found');
    }

    if (candidate.job.recruiterId !== recruiterId) {
      throw new ForbiddenException('Access denied');
    }

    return this.prisma.candidateVideo.findMany({
      where: {
        candidateId,
        isSelected: true,
      },
      include: {
        question: true,
        reviews: {
          include: {
            reviewer: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
          },
        },
      },
      orderBy: {
        question: {
          orderIndex: 'asc',
        },
      },
    });
  }

  /**
   * Stream video file
   */
  async getVideoStream(id: string) {
    const video = await this.prisma.candidateVideo.findUnique({
      where: { id },
    });

    if (!video) {
      throw new NotFoundException('Video not found');
    }

    // Handle both absolute and relative paths
    let filePath: string;
    if (path.isAbsolute(video.filePath)) {
      filePath = video.filePath;
    } else {
      // For relative paths like "uploads/video-xxx.webm", join with app root
      filePath = path.resolve(video.filePath);
    }

    if (!fs.existsSync(filePath)) {
      // Try joining with uploadDir as fallback
      const fileName = path.basename(video.filePath);
      const altPath = path.join(this.uploadDir, fileName);
      if (fs.existsSync(altPath)) {
        filePath = altPath;
      } else {
        throw new NotFoundException(`Video file not found: ${filePath}`);
      }
    }

    return {
      filePath,
      mimeType: video.mimeType,
      fileName: video.fileName,
    };
  }
}
