import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ChatsRepository } from './repositories/chats.repository';
import { CreateChatRoomDto } from './dto/create-chat-room.dto';
import { CreateMessageDto } from './dto/create-message.dto';
import { UsersService } from '../users/users.service';

@Injectable()
export class ChatsService {
  constructor(
    private chatsRepository: ChatsRepository,
    private eventEmitter: EventEmitter2,
    private usersService: UsersService,
  ) {}

  // 채팅방 생성 또는 기존 채팅방 반환
  async createOrGetChatRoom(
    userId: number,
    createChatRoomDto: CreateChatRoomDto,
  ) {
    const { otherUserId } = createChatRoomDto;

    // 자기 자신과 채팅방 생성 방지
    if (userId === otherUserId) {
      throw new BadRequestException('Cannot create chat room with yourself');
    }

    // 삭제된 유저와 채팅방 생성 방지
    const isDeleted = await this.usersService.isUserDeleted(otherUserId);
    if (isDeleted) {
      throw new BadRequestException(
        'Cannot create chat room with a deleted user',
      );
    }

    // 차단 여부 확인 (양방향)
    const blockedIds = await this.usersService.getBlockedUserIds(userId);
    if (blockedIds.includes(otherUserId)) {
      throw new BadRequestException(
        'Cannot create chat room with a blocked user',
      );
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

  // 내 채팅방 목록 조회 (hasUnread 포함, 차단 유저 제외)
  async getMyChatRooms(userId: number, lastId?: number) {
    const blockedIds = await this.usersService.getBlockedUserIds(userId);
    const allRooms = await this.chatsRepository.findMyChatRooms(userId, lastId);
    const rooms = blockedIds.length > 0
      ? allRooms.filter(
          (room) => !room.users.some((u) => blockedIds.includes(u.id)),
        )
      : allRooms;
    const roomIds = rooms.map((r) => r.id);
    const cursors = await this.chatsRepository.findReadCursorsForUser(
      userId,
      roomIds,
    );
    const cursorByRoom = new Map(
      cursors.map((c) => [c.chatRoomId, c.lastReadMessageId]),
    );
    return rooms.map((room) => {
      const lastMsg = room.chatMessages[0];
      const lastReadId = cursorByRoom.get(room.id) ?? null;
      const lastMessageIsFromOther = lastMsg && lastMsg.user.id !== userId;
      const hasUnread =
        !!lastMsg &&
        lastMessageIsFromOther &&
        (lastReadId === null || lastMsg.id > lastReadId);
      return { ...room, hasUnread };
    });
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

    // 상대방이 나를 차단했는지 확인
    const otherUser = chatRoom.users.find((u) => u.id !== userId);
    let isBlockedByOther = false;
    let isOtherUserDeleted = false;
    if (otherUser) {
      const blockedByIds =
        await this.usersService.getBlockedUserIds(otherUser.id);
      isBlockedByOther = blockedByIds.includes(userId);
      isOtherUserDeleted = await this.usersService.isUserDeleted(otherUser.id);
    }

    return { ...chatRoom, isBlockedByOther, isOtherUserDeleted };
  }

  // 메시지 전송
  async sendMessage(
    chatRoomId: number,
    userId: number,
    createMessageDto: CreateMessageDto,
  ) {
    // 채팅방 존재 및 권한 확인
    await this.getChatRoom(chatRoomId, userId);

    // 메시지 생성
    return this.chatsRepository.createMessage(
      chatRoomId,
      userId,
      createMessageDto.content,
    );
  }

  // 메시지 목록 조회 (첫 페이지만 읽음 커서 갱신, 상대방 읽음 정보 포함)
  async getMessages(
    chatRoomId: number,
    userId: number,
    lastId?: number,
    limit = 30,
  ) {
    const chatRoom = await this.getChatRoom(chatRoomId, userId);

    const messages = await this.chatsRepository.findMessages(
      chatRoomId,
      lastId,
      limit,
    );
    const reversed = messages.reverse();

    // 첫 페이지(입장) 시에만 읽음 커서 갱신 (이번에 조회한 메시지 중 최신 id)
    if (lastId === undefined && reversed.length > 0) {
      const latestId = reversed[reversed.length - 1].id;
      await this.chatsRepository.upsertReadCursor(userId, chatRoomId, latestId);
      this.eventEmitter.emit('chat.read_cursor_updated', {
        chatRoomId,
        userId,
        lastReadMessageId: latestId,
      });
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

  /** 상대가 방에 있을 때 즉시 읽음 처리 (커서 갱신 + 소켓 브로드캐스트) */
  async markAsReadByUser(
    chatRoomId: number,
    userId: number,
    lastReadMessageId: number,
  ) {
    await this.chatsRepository.upsertReadCursor(
      userId,
      chatRoomId,
      lastReadMessageId,
    );
    this.eventEmitter.emit('chat.read_cursor_updated', {
      chatRoomId,
      userId,
      lastReadMessageId,
    });
  }

  /** 상대방의 마지막 읽은 메시지 id (Gateway에서 new_message 시 사용) */
  async getOtherUserLastReadMessageId(
    chatRoomId: number,
    currentUserId: number,
  ): Promise<number | null> {
    const chatRoom = await this.chatsRepository.findChatRoomById(chatRoomId);
    if (!chatRoom) return null;
    const otherUser = chatRoom.users.find((u) => u.id !== currentUserId);
    if (!otherUser) return null;
    const cursor = await this.chatsRepository.findReadCursor(
      chatRoomId,
      otherUser.id,
    );
    return cursor?.lastReadMessageId ?? null;
  }
}
