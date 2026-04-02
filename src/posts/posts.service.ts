import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { EmotionVisibility } from '@prisma/client';
import { CreatePostDto } from './dto/create-post.dto';
import { CreateCommentDto } from './dto/create-comment.dto';
import { PostsRepository } from './repositories/posts.repository';
import { CommentsRepository } from './repositories/comments.repository';
import { UsersService } from '../users/users.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class PostsService {
  constructor(
    private postsRepository: PostsRepository,
    private commentsRepository: CommentsRepository,
    private usersService: UsersService,
    private notificationsService: NotificationsService,
  ) {}

  private maskDeletedComment<
    T extends { deletedAt: Date | null; content: string; childrenComments?: any[] },
  >(comment: T): T {
    const masked = comment.deletedAt
      ? { ...comment, content: 'This comment has been deleted.' }
      : comment;
    if (masked.childrenComments) {
      return {
        ...masked,
        childrenComments: masked.childrenComments.map((reply: any) =>
          reply.deletedAt
            ? { ...reply, content: 'This comment has been deleted.' }
            : reply,
        ),
      };
    }
    return masked;
  }

  private maskEmotion<
    T extends { emotion?: any; emotionVisibility?: any; userId?: number },
  >(post: T, viewerId?: number): T {
    if (
      post.emotionVisibility === EmotionVisibility.HIDDEN &&
      post.userId !== viewerId
    ) {
      return { ...post, emotion: null };
    }
    return post;
  }

  // 게시글 작성
  async createPost(userId: number, createPostDto: CreatePostDto) {
    return this.postsRepository.create({
      title: createPostDto.title,
      content: createPostDto.content,
      emotion: createPostDto.emotion,
      emotionVisibility: createPostDto.emotionVisibility,
      userId,
    });
  }

  // 게시글 전체 조회 (lastId 기반 pagination)
  async getPosts(userId?: number, lastId?: number, limit = 20) {
    const blockedIds = userId
      ? await this.usersService.getAllHiddenUserIds(userId)
      : [];
    const posts = await this.postsRepository.findMany(lastId, limit, blockedIds);
    return posts.map((p) => this.maskEmotion(p, userId));
  }

  // 내가 쓴 게시글 조회
  async getMyPosts(userId: number, lastId?: number, limit = 20) {
    const posts = await this.postsRepository.findMyPosts(userId, lastId, limit);
    return posts.map((p) => this.maskEmotion(p, userId));
  }

  // 내가 좋아요한 게시글 조회
  async getLikedPosts(userId: number, lastId?: number, limit = 20) {
    const [reportedPostIds, hiddenUserIds] = await Promise.all([
      this.postsRepository.getReportedPostIds(userId),
      this.usersService.getAllHiddenUserIds(userId),
    ]);
    const posts = await this.postsRepository.findLikedPosts(
      userId,
      lastId,
      limit,
      reportedPostIds,
      hiddenUserIds,
    );
    return posts.map((p) => this.maskEmotion(p, userId));
  }

  // 내가 댓글 단 게시글 조회
  async getCommentedPosts(userId: number, lastId?: number, limit = 20) {
    const [reportedPostIds, hiddenUserIds] = await Promise.all([
      this.postsRepository.getReportedPostIds(userId),
      this.usersService.getAllHiddenUserIds(userId),
    ]);
    const posts = await this.postsRepository.findCommentedPosts(
      userId,
      lastId,
      limit,
      reportedPostIds,
      hiddenUserIds,
    );
    return posts.map((p) => this.maskEmotion(p, userId));
  }

  // 게시글 하나 조회 (상세 정보)
  async getPost(postId: number, userId?: number) {
    const post = await this.postsRepository.findById(postId);

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    // 내가 좋아요를 눌렀는지 확인
    let isLiked = false;
    if (userId) {
      const like = await this.postsRepository.findPostLike(postId, userId);
      isLiked = !!like;
    }

    const maskedComments = post.comments.map((c) => this.maskDeletedComment(c));
    return this.maskEmotion({ ...post, comments: maskedComments, isLiked }, userId);
  }

  // 댓글 작성
  async createComment(
    postId: number,
    userId: number,
    createCommentDto: CreateCommentDto,
  ) {
    // 게시글 존재 확인
    const post = await this.postsRepository.findById(postId);

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    // 게시글 작성자가 나를 차단했거나 내가 차단한 경우
    if (post.userId !== userId) {
      const hiddenIds = await this.usersService.getAllHiddenUserIds(userId);
      if (hiddenIds.includes(post.userId)) {
        throw new ForbiddenException('You cannot comment on this post');
      }
    }

    // 대댓글인 경우 부모 댓글 확인
    if (createCommentDto.parentCommentId) {
      const parentComment = await this.commentsRepository.findById(
        createCommentDto.parentCommentId,
      );

      if (!parentComment) {
        throw new NotFoundException('Parent comment not found');
      }

      if (parentComment.postId !== postId) {
        throw new BadRequestException(
          'Parent comment does not belong to this post',
        );
      }
    }

    const comment = await this.commentsRepository.create({
      content: createCommentDto.content,
      userId,
      postId,
      parentCommentId: createCommentDto.parentCommentId,
    });

    // 게시글 작성자에게 알림 (본인 제외)
    if (post.userId !== userId) {
      this.notificationsService.sendToUser(post.userId, {
        title: 'New Comment',
        body: `@${comment.user.username} commented on your Jelly`,
        data: { type: 'comment', postId },
      });
    }

    return comment;
  }

  // 게시글 좋아요
  async likePost(postId: number, userId: number) {
    // 게시글 존재 확인
    const post = await this.postsRepository.findById(postId);

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    // 게시글 작성자가 나를 차단했거나 내가 차단한 경우
    if (post.userId !== userId) {
      const hiddenIds = await this.usersService.getAllHiddenUserIds(userId);
      if (hiddenIds.includes(post.userId)) {
        throw new ForbiddenException('You cannot like this post');
      }
    }

    // 이미 좋아요를 눌렀는지 확인
    const existingLike = await this.postsRepository.findPostLike(
      postId,
      userId,
    );

    if (existingLike) {
      // 이미 좋아요를 눌렀다면 취소 (토글)
      await this.postsRepository.deleteLike(existingLike.id);

      return {
        message: 'Post unliked',
        isLiked: false,
      };
    }

    // 좋아요 생성
    await this.postsRepository.createLike(postId, userId);

    // 게시글 작성자에게 알림 (본인 제외)
    if (post.userId !== userId) {
      this.notificationsService.sendToUser(post.userId, {
        title: 'New Like',
        body: 'Someone liked your Jelly',
        data: { type: 'like', postId },
      });
    }

    return {
      message: 'Post liked',
      isLiked: true,
    };
  }

  // 댓글 좋아요
  async likeComment(commentId: number, userId: number) {
    // 댓글 존재 확인
    const comment = await this.commentsRepository.findById(commentId);

    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    // 이미 좋아요를 눌렀는지 확인
    const existingLike = await this.commentsRepository.findCommentLike(
      commentId,
      userId,
    );

    if (existingLike) {
      // 이미 좋아요를 눌렀다면 취소 (토글)
      await this.commentsRepository.deleteLike(existingLike.id);

      return {
        message: 'Comment unliked',
        isLiked: false,
      };
    }

    // 좋아요 생성
    await this.commentsRepository.createLike(commentId, userId);

    return {
      message: 'Comment liked',
      isLiked: true,
    };
  }

  // 게시글 신고
  async reportPost(postId: number, reporterId: number, reason: string) {
    const post = await this.postsRepository.findById(postId);
    if (!post) {
      throw new NotFoundException('Post not found');
    }

    if (post.userId === reporterId) {
      throw new BadRequestException('Cannot report your own post');
    }

    const existingReport = await this.postsRepository.findReport(
      postId,
      reporterId,
    );
    if (existingReport) {
      throw new BadRequestException('You have already reported this post');
    }

    await this.postsRepository.createReport(postId, reporterId, reason);
    return { message: 'Post reported successfully' };
  }

  // 댓글 삭제 (soft delete)
  async deleteComment(commentId: number, userId: number) {
    const comment = await this.commentsRepository.findById(commentId);

    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    if (comment.userId !== userId) {
      throw new ForbiddenException('You can only delete your own comments');
    }

    await this.commentsRepository.softDelete(commentId);

    return { message: 'Comment deleted successfully' };
  }

  // 게시글 삭제 (soft delete)
  async deletePost(postId: number, userId: number) {
    const post = await this.postsRepository.findById(postId);

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    if (post.userId !== userId) {
      throw new ForbiddenException('You can only delete your own posts');
    }

    await this.postsRepository.softDeletePost(postId);

    return {
      message: 'Post deleted successfully',
    };
  }
}
