import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { ChatsRepository } from './repositories/chats.repository';
import { CreateChatRoomDto } from './dto/create-chat-room.dto';
import { CreateMessageDto } from './dto/create-message.dto';

@Injectable()
export class ChatsService {
  constructor(private chatsRepository: ChatsRepository) {}

  // 채팅방 생성 또는 기존 채팅방 반환
  async createOrGetChatRoom(userId: number, createChatRoomDto: CreateChatRoomDto) {
    const { otherUserId } = createChatRoomDto;

    // 자기 자신과 채팅방 생성 방지
    if (userId === otherUserId) {
      throw new BadRequestException('Cannot create chat room with yourself');
    }

    // 기존 채팅방 확인
    const existingChatRoom = await this.chatsRepository.findChatRoomByUsers([
      userId,
      otherUserId,
    ]);

    if (existingChatRoom) {
      return existingChatRoom;
    }

    // 새 채팅방 생성
    return this.chatsRepository.createChatRoom([userId, otherUserId]);
  }

  // 내 채팅방 목록 조회
  async getMyChatRooms(userId: number, lastId?: number) {
    return this.chatsRepository.findMyChatRooms(userId, lastId);
  }

  // 채팅방 상세 조회
  async getChatRoom(chatRoomId: number, userId: number) {
    const chatRoom = await this.chatsRepository.findChatRoomById(chatRoomId);

    if (!chatRoom) {
      throw new NotFoundException('Chat room not found');
    }

    // 사용자가 채팅방에 속해있는지 확인
    const isMember = chatRoom.users.some((user) => user.id === userId);
    if (!isMember) {
      throw new BadRequestException('You are not a member of this chat room');
    }

    return chatRoom;
  }

  // 메시지 전송
  async sendMessage(
    chatRoomId: number,
    userId: number,
    createMessageDto: CreateMessageDto,
  ) {
    // 채팅방 존재 및 권한 확인
    const chatRoom = await this.getChatRoom(chatRoomId, userId);

    // 메시지 생성
    return this.chatsRepository.createMessage(
      chatRoomId,
      userId,
      createMessageDto.content,
    );
  }

  // 메시지 목록 조회 (입장 시 읽음 커서 갱신, 상대방 읽음 정보 포함)
  async getMessages(chatRoomId: number, userId: number, lastId?: number) {
    const chatRoom = await this.getChatRoom(chatRoomId, userId);

    const messages = await this.chatsRepository.findMessages(chatRoomId, lastId);
    const reversed = messages.reverse();

    // 입장 시: 현재 유저의 읽음 커서를 이번에 조회한 메시지 중 최신 id로 갱신
    if (reversed.length > 0) {
      const latestId = reversed[reversed.length - 1].id;
      await this.chatsRepository.upsertReadCursor(userId, chatRoomId, latestId);
    }

    // 상대방의 마지막 읽은 메시지 id (내 메시지 읽음 표시용)
    const otherUser = chatRoom.users.find((u) => u.id !== userId);
    const otherReadCursor = otherUser
      ? await this.chatsRepository.findReadCursor(chatRoomId, otherUser.id)
      : null;
    const otherUserLastReadMessageId =
      otherReadCursor?.lastReadMessageId ?? null;

    return {
      messages: reversed,
      otherUserLastReadMessageId,
    };
  }
}
