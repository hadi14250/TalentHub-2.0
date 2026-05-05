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
import { ReviewsService } from './reviews.service';
import { CreateReviewDto, UpdateReviewDto } from './dto';
import { CurrentUser, Roles } from '../common/decorators';
import { RolesGuard } from '../common/guards';
import { Role } from '@prisma/client';

@Controller('reviews')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(Role.RECRUITER, Role.ADMIN)
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Post()
  create(
    @CurrentUser('id') reviewerId: string,
    @Body() createReviewDto: CreateReviewDto,
  ) {
    return this.reviewsService.create(reviewerId, createReviewDto);
  }

  @Get('video/:videoId')
  findByVideo(
    @Param('videoId') videoId: string,
    @CurrentUser('id') reviewerId: string,
  ) {
    return this.reviewsService.findByVideo(videoId, reviewerId);
  }

  @Get('video/:videoId/rating')
  getAverageRating(@Param('videoId') videoId: string) {
    return this.reviewsService.getAverageRating(videoId);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @CurrentUser('id') reviewerId: string,
    @Body() updateReviewDto: UpdateReviewDto,
  ) {
    return this.reviewsService.update(id, reviewerId, updateReviewDto);
  }

  @Delete(':id')
  remove(
    @Param('id') id: string,
    @CurrentUser('id') reviewerId: string,
  ) {
    return this.reviewsService.remove(id, reviewerId);
  }
}
