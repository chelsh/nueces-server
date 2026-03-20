import { IsString, IsNotEmpty, IsOptional, IsEnum } from 'class-validator';
import { Emotion, EmotionVisibility } from '@prisma/client';

export class CreatePostDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  content: string;

  @IsOptional()
  @IsEnum(Emotion)
  emotion?: Emotion;

  @IsOptional()
  @IsEnum(EmotionVisibility)
  emotionVisibility?: EmotionVisibility;
}
