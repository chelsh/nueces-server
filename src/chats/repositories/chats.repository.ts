import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ChatsRepository {
  constructor(private prisma: PrismaService) {}

  // 채팅방 생성 (1:1)
  async createChatRoom(userIds: number[]) {
    return this.prisma.chatRoom.create({
      data: {
        users: {
          connect: userIds.map((id) => ({ id })),
        },
      },
      include: {
        users: {
          select: {
            id: true,
            username: true,
          },
        },
      },
    });
  }

  // 채팅방 목록 조회 (내가 속한)
  async findMyChatRooms(userId: number, lastId?: number, limit = 20) {
    return this.prisma.chatRoom.findMany({
      where: {
        deletedAt: null,
        users: {
          some: {
            id: userId,
          },
        },
        ...(lastId && {
          id: {
            lt: lastId,
          },
        }),
      },
      orderBy: {
        updatedAt: 'desc',
      },
      take: limit,
      include: {
        users: {
          select: {
            id: true,
            username: true,
          },
        },
        chatMessages: {
          orderBy: {
            createdAt: 'desc',
          },
          take: 1,
          include: {
            user: {
              select: {
                id: true,
                username: true,
              },
            },
          },
        },
      },
    });
  }

  // 채팅방 상세 조회
  async findChatRoomById(chatRoomId: number) {
    return this.prisma.chatRoom.findUnique({
      where: {
        id: chatRoomId,
        deletedAt: null,
      },
      include: {
        users: {
          select: {
            id: true,
            username: true,
          },
        },
      },
    });
  }

  // 메시지 생성
  async createMessage(chatRoomId: number, userId: number, content: string) {
    return this.prisma.chatMessage.create({
      data: {
        chatRoomId,
        userId,
        content,
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
          },
        },
      },
    });
  }

  // 메시지 목록 조회
  async findMessages(chatRoomId: number, lastId?: number, limit = 50) {
    return this.prisma.chatMessage.findMany({
      where: {
        chatRoomId,
        deletedAt: null,
        ...(lastId && {
          id: {
            lt: lastId,
          },
        }),
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: limit,
      include: {
        user: {
          select: {
            id: true,
            username: true,
          },
        },
      },
    });
  }

  // 읽음 커서 갱신 (입장 시 최신 메시지 id로)
  async upsertReadCursor(
    userId: number,
    chatRoomId: number,
    lastReadMessageId: number,
  ) {
    return this.prisma.chatReadCursor.upsert({
      where: {
        userId_chatRoomId: { userId, chatRoomId },
      },
      create: { userId, chatRoomId, lastReadMessageId },
      update: { lastReadMessageId },
    });
  }

  // 특정 유저의 채팅방 읽음 커서 조회
  async findReadCursor(chatRoomId: number, userId: number) {
    return this.prisma.chatReadCursor.findUnique({
      where: {
        userId_chatRoomId: { userId, chatRoomId },
      },
      select: { lastReadMessageId: true },
    });
  }

  // 여러 채팅방에 대한 유저 읽음 커서 일괄 조회 (목록용)
  async findReadCursorsForUser(userId: number, chatRoomIds: number[]) {
    if (chatRoomIds.length === 0) return [];
    return this.prisma.chatReadCursor.findMany({
      where: {
        userId,
        chatRoomId: { in: chatRoomIds },
      },
      select: { chatRoomId: true, lastReadMessageId: true },
    });
  }

  // 두 사용자 간의 기존 채팅방 찾기
  async findChatRoomByUsers(userIds: number[]) {
    return this.prisma.chatRoom.findFirst({
      where: {
        deletedAt: null,
        AND: userIds.map((userId) => ({
          users: {
            some: {
              id: userId,
            },
          },
        })),
      },
      include: {
        users: {
          select: {
            id: true,
            username: true,
          },
        },
      },
    });
  }
}
