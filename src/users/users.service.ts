import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { UsersRepository } from './repositories/users.repository';

@Injectable()
export class UsersService {
  constructor(private usersRepository: UsersRepository) {}

  async isUserDeleted(userId: number): Promise<boolean> {
    const user = await this.usersRepository.findUserById(userId);
    return !user || !!user.deletedAt;
  }

  async blockUser(blockerId: number, blockedId: number) {
    if (blockerId === blockedId) {
      throw new BadRequestException('Cannot block yourself');
    }

    const existing = await this.usersRepository.findBlock(blockerId, blockedId);
    if (existing) {
      throw new ConflictException('User is already blocked');
    }

    await this.usersRepository.blockUser(blockerId, blockedId);
    return { message: 'User blocked successfully' };
  }

  async unblockUser(blockerId: number, blockedId: number) {
    const existing = await this.usersRepository.findBlock(blockerId, blockedId);
    if (!existing) {
      throw new NotFoundException('Block not found');
    }

    await this.usersRepository.unblockUser(blockerId, blockedId);
    return { message: 'User unblocked successfully' };
  }

  async getBlockedUsers(userId: number) {
    return this.usersRepository.findBlockedUsers(userId);
  }

  async getBlockedUserIds(userId: number): Promise<number[]> {
    return this.usersRepository.getBlockedUserIds(userId);
  }

  async reportUser(reporterId: number, reportedUserId: number, reason: string) {
    if (reporterId === reportedUserId) {
      throw new BadRequestException('Cannot report yourself');
    }

    const existing = await this.usersRepository.findUserReport(
      reporterId,
      reportedUserId,
    );
    if (existing) {
      throw new ConflictException('You have already reported this user');
    }

    await this.usersRepository.createUserReport(
      reporterId,
      reportedUserId,
      reason,
    );
    return { message: 'User reported successfully' };
  }

  async getAllHiddenUserIds(userId: number): Promise<number[]> {
    const [blockedIds, blockedByIds] = await Promise.all([
      this.usersRepository.getBlockedUserIds(userId),
      this.usersRepository.getBlockedByUserIds(userId),
    ]);
    return [...new Set([...blockedIds, ...blockedByIds])];
  }
}
