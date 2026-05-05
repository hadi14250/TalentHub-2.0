import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { VideosService } from './videos.service';
import { VideosController } from './videos.controller';
import { VideoPortalController } from './video-portal.controller';

@Module({
  imports: [
    MulterModule.register({
      dest: process.env.UPLOAD_DIR || './uploads',
    }),
  ],
  controllers: [VideosController, VideoPortalController],
  providers: [VideosService],
  exports: [VideosService],
})
export class VideosModule {}
