import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  Res,
  StreamableFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import type { Response } from 'express';
import { createReadStream } from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { VideosService } from './videos.service';
import { CreateVideoDto, SelectVideoDto } from './dto';

const videoStorage = diskStorage({
  destination: process.env.UPLOAD_DIR || './uploads',
  filename: (req, file, callback) => {
    const uniqueSuffix = uuidv4();
    const ext = extname(file.originalname) || '.webm';
    callback(null, `video-${uniqueSuffix}${ext}`);
  },
});

const videoFileFilter = (
  req: any,
  file: Express.Multer.File,
  callback: (error: Error | null, acceptFile: boolean) => void,
) => {
  const allowedMimes = [
    'video/webm',
    'video/mp4',
    'video/quicktime',
    'video/x-matroska', // mkv
    'application/octet-stream', // Sometimes browsers send this
  ];
  // Also accept any video/* type
  if (allowedMimes.includes(file.mimetype) || file.mimetype.startsWith('video/')) {
    callback(null, true);
  } else {
    callback(new BadRequestException(`Invalid video format: ${file.mimetype}`), false);
  }
};

/**
 * Public controller for candidate video uploads
 * Uses token-based authentication
 */
@Controller('portal/:token/videos')
export class VideoPortalController {
  constructor(private readonly videosService: VideosService) {}

  @Post()
  @UseInterceptors(
    FileInterceptor('video', {
      storage: videoStorage,
      fileFilter: videoFileFilter,
      limits: {
        fileSize: parseInt(process.env.MAX_FILE_SIZE || '104857600'), // 100MB default
      },
    }),
  )
  async uploadVideo(
    @Param('token') token: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() createVideoDto: CreateVideoDto,
  ) {
    if (!file) {
      throw new BadRequestException('Video file is required');
    }
    return this.videosService.uploadForCandidate(token, file, createVideoDto);
  }

  @Get('question/:questionId')
  getVideosForQuestion(
    @Param('token') token: string,
    @Param('questionId') questionId: string,
  ) {
    return this.videosService.getVideosForQuestion(token, questionId);
  }

  @Post('select')
  selectVideo(
    @Param('token') token: string,
    @Body() selectVideoDto: SelectVideoDto,
  ) {
    return this.videosService.selectVideo(token, selectVideoDto);
  }

  @Get(':id/stream')
  async streamVideo(
    @Param('id') id: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { filePath, mimeType, fileName } =
      await this.videosService.getVideoStream(id);

    res.set({
      'Content-Type': mimeType,
      'Content-Disposition': `inline; filename="${fileName}"`,
    });

    const fileStream = createReadStream(filePath);
    return new StreamableFile(fileStream);
  }
}
