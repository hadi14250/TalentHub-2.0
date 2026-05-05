import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReviewDto, UpdateReviewDto } from './dto';

@Injectable()
export class ReviewsService {
  constructor(private prisma: PrismaService) {}

  async create(reviewerId: string, createReviewDto: CreateReviewDto) {
    // Verify video exists and recruiter has access
    const video = await this.prisma.candidateVideo.findUnique({
      where: { id: createReviewDto.videoId },
      include: {
        candidate: {
          include: { job: true },
        },
      },
    });

    if (!video) {
      throw new NotFoundException('Video not found');
    }

    if (video.candidate.job.recruiterId !== reviewerId) {
      throw new ForbiddenException('Access denied');
    }

    // If this is a reply, verify the parent exists
    if (createReviewDto.parentId) {
      const parent = await this.prisma.videoReview.findUnique({
        where: { id: createReviewDto.parentId },
      });
      if (!parent) {
        throw new NotFoundException('Parent comment not found');
      }
    }

    // Create a new review/comment (allow multiple per user)
    return this.prisma.videoReview.create({
      data: {
        videoId: createReviewDto.videoId,
        reviewerId,
        rating: createReviewDto.parentId ? null : createReviewDto.rating, // Only top-level can have ratings
        comment: createReviewDto.comment,
        parentId: createReviewDto.parentId,
      },
      include: {
        reviewer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        replies: {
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
  }

  async findByVideo(videoId: string, recruiterId: string) {
    const video = await this.prisma.candidateVideo.findUnique({
      where: { id: videoId },
      include: {
        candidate: {
          include: { job: true },
        },
      },
    });

    if (!video) {
      throw new NotFoundException('Video not found');
    }

    if (video.candidate.job.recruiterId !== recruiterId) {
      throw new ForbiddenException('Access denied');
    }

    // Only get top-level reviews (parentId is null), with their replies nested
    return this.prisma.videoReview.findMany({
      where: { 
        videoId,
        parentId: null, // Only top-level
      },
      include: {
        reviewer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        replies: {
          include: {
            reviewer: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
            replies: {
              include: {
                reviewer: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                  },
                },
                replies: {
                  include: {
                    reviewer: {
                      select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                      },
                    },
                  },
                  orderBy: { createdAt: 'asc' },
                },
              },
              orderBy: { createdAt: 'asc' },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async update(id: string, reviewerId: string, updateReviewDto: UpdateReviewDto) {
    const review = await this.prisma.videoReview.findUnique({
      where: { id },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    if (review.reviewerId !== reviewerId) {
      throw new ForbiddenException('You can only edit your own reviews');
    }

    return this.prisma.videoReview.update({
      where: { id },
      data: updateReviewDto,
      include: {
        reviewer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });
  }

  async remove(id: string, reviewerId: string) {
    const review = await this.prisma.videoReview.findUnique({
      where: { id },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    if (review.reviewerId !== reviewerId) {
      throw new ForbiddenException('You can only delete your own reviews');
    }

    await this.prisma.videoReview.delete({ where: { id } });

    return { message: 'Review deleted successfully' };
  }

  async getAverageRating(videoId: string) {
    const result = await this.prisma.videoReview.aggregate({
      where: { videoId, rating: { not: null } },
      _avg: { rating: true },
      _count: { rating: true },
    });

    return {
      averageRating: result._avg.rating || 0,
      reviewCount: result._count.rating,
    };
  }
}
