import { IsOptional, IsInt } from 'class-validator';
import { Type } from 'class-transformer';

export class GetPostsDto {
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  lastId?: number;

  @IsOptional()
  @IsInt()
  @Type(() => Number)
  limit?: number;
}
