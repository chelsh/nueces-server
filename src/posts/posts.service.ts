import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { CreatePostDto } from './dto/create-post.dto';
import { CreateCommentDto } from './dto/create-comment.dto';
import { PostsRepository } from './repositories/posts.repository';
import { CommentsRepository } from './repositories/comments.repository';

@Injectable()
export class PostsService {
  constructor(
    private postsRepository: PostsRepository,
    private commentsRepository: CommentsRepository,
  ) {}

  // 게시글 작성
  async createPost(userId: number, createPostDto: CreatePostDto) {
    return this.postsRepository.create({
      title: createPostDto.title,
      content: createPostDto.content,
      userId,
    });
  }

  // 게시글 전체 조회 (lastId 기반 pagination)
  async getPosts(lastId?: number, limit = 20) {
    return this.postsRepository.findMany(lastId, limit);
  }

  // 내가 쓴 게시글 조회
  async getMyPosts(userId: number, lastId?: number, limit = 20) {
    return this.postsRepository.findMyPosts(userId, lastId, limit);
  }

  // 내가 좋아요한 게시글 조회
  async getLikedPosts(userId: number, lastId?: number, limit = 20) {
    return this.postsRepository.findLikedPosts(userId, lastId, limit);
  }

  // 내가 댓글 단 게시글 조회
  async getCommentedPosts(userId: number, lastId?: number, limit = 20) {
    return this.postsRepository.findCommentedPosts(userId, lastId, limit);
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

    return {
      ...post,
      isLiked,
    };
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

    return this.commentsRepository.create({
      content: createCommentDto.content,
      userId,
      postId,
      parentCommentId: createCommentDto.parentCommentId,
    });
  }

  // 게시글 좋아요
  async likePost(postId: number, userId: number) {
    // 게시글 존재 확인
    const post = await this.postsRepository.findById(postId);

    if (!post) {
      throw new NotFoundException('Post not found');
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
