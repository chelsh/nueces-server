import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ChatsService } from './chats.service';
import { CreateChatRoomDto } from './dto/create-chat-room.dto';
import { CreateMessageDto } from './dto/create-message.dto';
import { GetChatsDto } from './dto/get-chats.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('chats')
@UseGuards(JwtAuthGuard)
export class ChatsController {
  constructor(private chatsService: ChatsService) {}

  // 채팅방 생성
  @Post()
  async createChatRoom(
    @CurrentUser() user: any,
    @Body() createChatRoomDto: CreateChatRoomDto,
  ) {
    return this.chatsService.createOrGetChatRoom(
      user.userId,
      createChatRoomDto,
    );
  }

  // 내 채팅방 목록 조회
  @Get()
  async getMyChatRooms(@CurrentUser() user: any, @Query() query: GetChatsDto) {
    return this.chatsService.getMyChatRooms(user.userId, query.lastId);
  }

  // 채팅방 상세 조회
  @Get(':id')
  async getChatRoom(@Param('id') id: number, @CurrentUser() user: any) {
    return this.chatsService.getChatRoom(+id, user.userId);
  }

  // 메시지 전송
  @Post(':id/messages')
  async sendMessage(
    @Param('id') chatRoomId: number,
    @CurrentUser() user: any,
    @Body() createMessageDto: CreateMessageDto,
  ) {
    return this.chatsService.sendMessage(
      +chatRoomId,
      user.userId,
      createMessageDto,
    );
  }

  // 메시지 목록 조회
  @Get(':id/messages')
  async getMessages(
    @Param('id') chatRoomId: number,
    @CurrentUser() user: any,
    @Query() query: GetChatsDto,
  ) {
    return this.chatsService.getMessages(
      +chatRoomId,
      user.userId,
      query.lastId,
      query.limit,
    );
  }
}
