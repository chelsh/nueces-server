import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class UsersRepository {
  constructor(private prisma: PrismaService) {}

  async findUserById(id: number) {
    return this.prisma.user.findUnique({
      where: { id },
    });
  }

  async blockUser(blockerId: number, blockedId: number) {
    return this.prisma.userBlock.create({
      data: { blockerId, blockedId },
    });
  }

  async unblockUser(blockerId: number, blockedId: number) {
    return this.prisma.userBlock.delete({
      where: {
        blockerId_blockedId: { blockerId, blockedId },
      },
    });
  }

  async findBlock(blockerId: number, blockedId: number) {
    return this.prisma.userBlock.findUnique({
      where: {
        blockerId_blockedId: { blockerId, blockedId },
      },
    });
  }

  async findBlockedUsers(blockerId: number) {
    const blocks = await this.prisma.userBlock.findMany({
      where: { blockerId },
      include: {
        blocked: {
          select: {
            id: true,
            username: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return blocks.map((b) => b.blocked);
  }

  async getBlockedUserIds(userId: number): Promise<number[]> {
    const blocks = await this.prisma.userBlock.findMany({
      where: { blockerId: userId },
      select: { blockedId: true },
    });
    return blocks.map((b) => b.blockedId);
  }

  async createUserReport(reporterId: number, reportedUserId: number, reason: string) {
    return this.prisma.report.create({
      data: { reporterId, reportedUserId, reason },
    });
  }

  async findUserReport(reporterId: number, reportedUserId: number) {
    return this.prisma.report.findFirst({
      where: { reporterId, reportedUserId },
    });
  }

  async getBlockedByUserIds(userId: number): Promise<number[]> {
    const blocks = await this.prisma.userBlock.findMany({
      where: { blockedId: userId },
      select: { blockerId: true },
    });
    return blocks.map((b) => b.blockerId);
  }
}
