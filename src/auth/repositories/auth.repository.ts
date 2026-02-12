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

  async updateUser(id: number, data: { username?: string }) {
    return this.prisma.user.update({
      where: { id },
      data,
    });
  }
}
