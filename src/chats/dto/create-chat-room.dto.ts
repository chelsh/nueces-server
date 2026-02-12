import { IsNumber } from 'class-validator';

export class CreateChatRoomDto {
  @IsNumber()
  otherUserId: number;
}
