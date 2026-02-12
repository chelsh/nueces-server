import { IsOptional, IsNumber } from 'class-validator';
import { Type } from 'class-transformer';

export class GetChatsDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  lastId?: number;
}
