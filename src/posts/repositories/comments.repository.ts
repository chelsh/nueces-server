import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class CommentsRepository {
  constructor(private prisma: PrismaService) {}

  async create(data: {
    content: string;
    userId: number;
    postId: number;
    parentCommentId?: number;
  }) {
    return this.prisma.comment.create({
      data,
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

  async findById(commentId: number) {
    return this.prisma.comment.findUnique({
      where: {
        id: commentId,
        deletedAt: null,
      },
    });
  }

  async findCommentLike(commentId: number, userId: number) {
    return this.prisma.commentLike.findFirst({
      where: {
        commentId,
        userId,
      },
    });
  }

  async createLike(commentId: number, userId: number) {
    return this.prisma.commentLike.create({
      data: {
        commentId,
        userId,
      },
    });
  }

  async deleteLike(likeId: number) {
    return this.prisma.commentLike.delete({
      where: {
        id: likeId,
      },
    });
  }

  async softDelete(commentId: number) {
    return this.prisma.comment.update({
      where: { id: commentId },
      data: { deletedAt: new Date() },
    });
  }
}
