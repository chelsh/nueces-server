import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
} from '@nestjs/websockets';
import { OnEvent } from '@nestjs/event-emitter';
import { Server } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { Logger } from '@nestjs/common';
import { ChatsService } from './chats.service';
import { NotificationsService } from '../notifications/notifications.service';

const CHAT_ROOM_PREFIX = 'chat:';
const USER_ROOM_PREFIX = 'user:';

@WebSocketGateway({
  cors: { origin: '*' },
  namespace: '/',
})
export class ChatsGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ChatsGateway.name);

  constructor(
    private readonly chatsService: ChatsService,
    private readonly jwtService: JwtService,
    private readonly notificationsService: NotificationsService,
  ) {}

  afterInit() {
    this.logger.log('ChatsGateway initialized');
  }

  async handleConnection(client: any) {
    try {
      const token =
        client.handshake?.auth?.token ||
        client.handshake?.headers?.authorization?.replace('Bearer ', '');
      if (!token) {
        client.disconnect();
        return;
      }
      const payload = this.jwtService.verify(token, {
        secret: process.env.JWT_SECRET,
      });
      client.data.userId = payload.sub;
      client.join(`${USER_ROOM_PREFIX}${payload.sub}`);
      this.logger.log(`Client connected: ${client.id}, userId: ${payload.sub}`);
    } catch {
      client.disconnect();
    }
  }

  handleDisconnect(client: any) {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('join_chat_room')
  async handleJoinChatRoom(client: any, payload: { chatId: string }) {
    const userId = client.data?.userId;
    if (!userId || !payload?.chatId) return;
    const chatId = Number(payload.chatId);
    if (Number.isNaN(chatId)) return;
    try {
      await this.chatsService.getChatRoom(chatId, userId);
      client.join(`${CHAT_ROOM_PREFIX}${chatId}`);
    } catch {
      // not a member or invalid room
    }
  }

  @SubscribeMessage('leave_chat_room')
  handleLeaveChatRoom(client: any, payload: { chatId: string }) {
    if (payload?.chatId) {
      client.leave(`${CHAT_ROOM_PREFIX}${payload.chatId}`);
    }
  }

  @SubscribeMessage('send_message')
  async handleSendMessage(
    client: any,
    payload: { chatId: string; content: string },
  ) {
    const userId = client.data?.userId;
    if (!userId || !payload?.chatId || payload?.content?.trim() === undefined)
      return;
    const chatId = Number(payload.chatId);
    if (Number.isNaN(chatId)) return;
    const content = String(payload.content).trim();
    if (!content) return;
    try {
      const message = await this.chatsService.sendMessage(chatId, userId, {
        content,
      });
      const chatRoom = await this.chatsService.getChatRoom(chatId, userId);
      const otherUser = chatRoom.users.find((u) => u.id !== userId);
      const roomName = `${CHAT_ROOM_PREFIX}${chatId}`;
      let otherUserLastReadMessageId =
        await this.chatsService.getOtherUserLastReadMessageId(chatId, userId);

      if (otherUser) {
        const socketsInRoom = await this.server.in(roomName).fetchSockets();
        const recipientInRoom = socketsInRoom.some(
          (s) => s.data.userId === otherUser.id,
        );
        if (recipientInRoom) {
          await this.chatsService.markAsReadByUser(
            chatId,
            otherUser.id,
            message.id,
          );
          otherUserLastReadMessageId = message.id;
        } else {
          // 상대방이 채팅방 밖에 있을 때 푸시 알림 전송
          this.notificationsService.sendToUser(otherUser.id, {
            title: `@${message.user.username}`,
            body: message.content,
            data: { type: 'chat', chatId },
          });
        }
      }

      this.server.to(roomName).emit('new_message', {
        message: {
          id: message.id,
          content: message.content,
          user: message.user,
          createdAt: message.createdAt,
        },
        otherUserLastReadMessageId,
      });
      chatRoom.users.forEach((u) => {
        this.server.to(`${USER_ROOM_PREFIX}${u.id}`).emit('chat_updated', {
          chatId,
        });
      });
    } catch (err) {
      client.emit('send_message_error', { message: 'Failed to send message' });
    }
  }

  @OnEvent('chat.read_cursor_updated')
  handleReadCursorUpdated(payload: {
    chatRoomId: number;
    userId: number;
    lastReadMessageId: number;
  }) {
    this.server
      .to(`${CHAT_ROOM_PREFIX}${payload.chatRoomId}`)
      .emit('read_cursor_updated', {
        userId: payload.userId,
        lastReadMessageId: payload.lastReadMessageId,
      });
  }
}
