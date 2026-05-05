import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  Res,
  StreamableFile,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { createReadStream } from 'fs';
import { VideosService } from './videos.service';
import { CurrentUser, Roles } from '../common/decorators';
import { RolesGuard } from '../common/guards';
import { Role } from '@prisma/client';

@Controller('videos')
export class VideosController {
  constructor(private readonly videosService: VideosService) {}

  @Get('candidate/:candidateId')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(Role.RECRUITER, Role.ADMIN)
  findAllForCandidate(
    @Param('candidateId') candidateId: string,
    @CurrentUser('id') recruiterId: string,
  ) {
    return this.videosService.findAllForCandidate(candidateId, recruiterId);
  }

  @Get(':id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(Role.RECRUITER, Role.ADMIN)
  findOne(
    @Param('id') id: string,
    @CurrentUser('id') recruiterId: string,
  ) {
    return this.videosService.findOne(id, recruiterId);
  }

  // Stream endpoint is public for now to allow video element src attribute
  // TODO: Add signed URL approach for production security
  @Get(':id/stream')
  async streamVideo(
    @Param('id') id: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { filePath, mimeType, fileName } = await this.videosService.getVideoStream(id);
    
    res.set({
      'Content-Type': mimeType,
      'Content-Disposition': `inline; filename="${fileName}"`,
    });

    const fileStream = createReadStream(filePath);
    return new StreamableFile(fileStream);
  }
}
