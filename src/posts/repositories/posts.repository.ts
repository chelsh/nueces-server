import { Injectable } from '@nestjs/common';
import { Emotion, EmotionVisibility } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class PostsRepository {
  constructor(private prisma: PrismaService) {}

  async create(data: {
    title: string;
    content: string;
    emotion?: Emotion;
    emotionVisibility?: EmotionVisibility;
    userId: number;
  }) {
    return this.prisma.post.create({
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

  async findMany(lastId?: number, limit = 20, blockedUserIds: number[] = []) {
    const threeDaysAgo = new Date(Date.now() - 72 * 60 * 60 * 1000);
    return this.prisma.post.findMany({
      where: {
        deletedAt: null,
        createdAt: { gte: threeDaysAgo },
        ...(blockedUserIds.length > 0 && {
          userId: { notIn: blockedUserIds },
        }),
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
        _count: {
          select: {
            likes: true,
            comments: true,
          },
        },
      },
    });
  }

  async findById(postId: number) {
    return this.prisma.post.findUnique({
      where: {
        id: postId,
        deletedAt: null,
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
          },
        },
        comments: {
          where: {
            deletedAt: null,
            parentCommentId: null,
          },
          orderBy: {
            createdAt: 'asc',
          },
          include: {
            user: {
              select: {
                id: true,
                username: true,
              },
            },
            childrenComments: {
              where: {
                deletedAt: null,
              },
              orderBy: {
                createdAt: 'asc',
              },
              include: {
                user: {
                  select: {
                    id: true,
                    username: true,
                  },
                },
                _count: {
                  select: {
                    commentLikes: true,
                  },
                },
              },
            },
            _count: {
              select: {
                commentLikes: true,
              },
            },
          },
        },
        _count: {
          select: {
            likes: true,
            comments: true,
          },
        },
      },
    });
  }

  async findPostLike(postId: number, userId: number) {
    return this.prisma.postLike.findFirst({
      where: {
        postId,
        userId,
      },
    });
  }

  async createLike(postId: number, userId: number) {
    return this.prisma.postLike.create({
      data: {
        postId,
        userId,
      },
    });
  }

  async deleteLike(likeId: number) {
    return this.prisma.postLike.delete({
      where: {
        id: likeId,
      },
    });
  }

  async findMyPosts(userId: number, lastId?: number, limit = 20) {
    return this.prisma.post.findMany({
      where: {
        userId,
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
        _count: {
          select: {
            likes: true,
            comments: true,
          },
        },
      },
    });
  }

  async findLikedPosts(
    userId: number,
    lastId?: number,
    limit = 20,
    excludePostIds: number[] = [],
    excludeUserIds: number[] = [],
  ) {
    return this.prisma.post.findMany({
      where: {
        deletedAt: null,
        likes: {
          some: {
            userId,
          },
        },
        ...(excludePostIds.length > 0 && {
          id: { notIn: excludePostIds },
        }),
        ...(excludeUserIds.length > 0 && {
          userId: { notIn: excludeUserIds },
        }),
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
        _count: {
          select: {
            likes: true,
            comments: true,
          },
        },
      },
    });
  }

  async findCommentedPosts(
    userId: number,
    lastId?: number,
    limit = 20,
    excludePostIds: number[] = [],
    excludeUserIds: number[] = [],
  ) {
    return this.prisma.post.findMany({
      where: {
        deletedAt: null,
        comments: {
          some: {
            userId,
            deletedAt: null,
          },
        },
        ...(excludePostIds.length > 0 && {
          id: { notIn: excludePostIds },
        }),
        ...(excludeUserIds.length > 0 && {
          userId: { notIn: excludeUserIds },
        }),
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
        _count: {
          select: {
            likes: true,
            comments: true,
          },
        },
      },
    });
  }

  async createReport(postId: number, reporterId: number, reason: string) {
    return this.prisma.report.create({
      data: { postId, reporterId, reason },
    });
  }

  async getReportedPostIds(reporterId: number): Promise<number[]> {
    const reports = await this.prisma.report.findMany({
      where: { reporterId },
      select: { postId: true },
    });
    return reports.filter((r) => r.postId != null).map((r) => r.postId!);
  }

  async findReport(postId: number, reporterId: number) {
    return this.prisma.report.findFirst({
      where: { postId, reporterId },
    });
  }

  async softDeletePost(postId: number) {
    return this.prisma.post.update({
      where: {
        id: postId,
      },
      data: {
        deletedAt: new Date(),
      },
    });
  }
}
