import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AuthRepository {
  constructor(private prisma: PrismaService) {}

  async findUserByUsername(username: string) {
    return this.prisma.user.findUnique({
      where: { username },
    });
  }

  async findUserById(id: number) {
    return this.prisma.user.findUnique({
      where: { id },
    });
  }

  async createUser(username: string) {
    return this.prisma.user.create({
      data: { username },
    });
  }

  async updateUser(id: number, data: { username?: string; email?: string; emailVerified?: boolean }) {
    return this.prisma.user.update({
      where: { id },
      data,
    });
  }

  async findUserByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
    });
  }

  async createVerificationCode(email: string, code: string, expiresAt: Date, userId?: number) {
    // Delete any existing codes for this email
    await this.prisma.verificationCode.deleteMany({
      where: { email },
    });

    return this.prisma.verificationCode.create({
      data: {
        email,
        code,
        expiresAt,
        userId: userId || null,
      },
    });
  }

  async findVerificationCode(email: string, code: string) {
    return this.prisma.verificationCode.findFirst({
      where: {
        email,
        code,
        expiresAt: {
          gte: new Date(),
        },
      },
    });
  }

  async findVerificationCodeByUserId(userId: number, email: string, code: string) {
    return this.prisma.verificationCode.findFirst({
      where: {
        userId,
        email,
        code,
        expiresAt: {
          gte: new Date(),
        },
      },
    });
  }

  async deleteVerificationCode(id: number) {
    return this.prisma.verificationCode.delete({
      where: { id },
    });
  }

  async softDeleteUser(id: number) {
    return this.prisma.user.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
