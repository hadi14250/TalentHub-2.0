import { IsString, IsNotEmpty } from 'class-validator';

export class SelectVideoDto {
  @IsString()
  @IsNotEmpty()
  videoId: string;
}
