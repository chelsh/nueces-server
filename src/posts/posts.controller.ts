import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Delete,
} from '@nestjs/common';
import { PostsService } from './posts.service';
import { CreatePostDto } from './dto/create-post.dto';
import { CreateCommentDto } from './dto/create-comment.dto';
import { GetPostsDto } from './dto/get-posts.dto';
import { ReportPostDto } from './dto/report-post.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('posts')
@UseGuards(JwtAuthGuard)
export class PostsController {
  constructor(private postsService: PostsService) {}

  // 게시글 작성
  @Post()
  async createPost(
    @CurrentUser() user: any,
    @Body() createPostDto: CreatePostDto,
  ) {
    return this.postsService.createPost(user.userId, createPostDto);
  }

  // 게시글 전체 조회
  @Get()
  async getPosts(@CurrentUser() user: any, @Query() query: GetPostsDto) {
    return this.postsService.getPosts(user.userId, query.lastId, query.limit);
  }

  // 내가 쓴 게시글 조회
  @Get('my/posts')
  async getMyPosts(@CurrentUser() user: any, @Query() query: GetPostsDto) {
    return this.postsService.getMyPosts(user.userId, query.lastId);
  }

  // 내가 좋아요한 게시글 조회
  @Get('my/liked')
  async getLikedPosts(@CurrentUser() user: any, @Query() query: GetPostsDto) {
    return this.postsService.getLikedPosts(user.userId, query.lastId);
  }

  // 내가 댓글 단 게시글 조회
  @Get('my/commented')
  async getCommentedPosts(
    @CurrentUser() user: any,
    @Query() query: GetPostsDto,
  ) {
    return this.postsService.getCommentedPosts(user.userId, query.lastId);
  }

  // 게시글 상세 조회
  @Get(':id')
  async getPost(@Param('id') id: number, @CurrentUser() user: any) {
    return this.postsService.getPost(+id, user.userId);
  }

  // 댓글 작성
  @Post(':id/comments')
  async createComment(
    @Param('id') postId: number,
    @CurrentUser() user: any,
    @Body() createCommentDto: CreateCommentDto,
  ) {
    return this.postsService.createComment(
      +postId,
      user.userId,
      createCommentDto,
    );
  }

  // 게시글 좋아요
  @Post(':id/like')
  async likePost(@Param('id') postId: number, @CurrentUser() user: any) {
    return this.postsService.likePost(+postId, user.userId);
  }

  // 댓글 좋아요
  @Post('comments/:commentId/like')
  async likeComment(
    @Param('commentId') commentId: number,
    @CurrentUser() user: any,
  ) {
    return this.postsService.likeComment(+commentId, user.userId);
  }

  // 게시글 신고
  @Post(':id/report')
  async reportPost(
    @Param('id') postId: number,
    @CurrentUser() user: any,
    @Body() reportPostDto: ReportPostDto,
  ) {
    return this.postsService.reportPost(
      +postId,
      user.userId,
      reportPostDto.reason,
    );
  }

  // 댓글 삭제 (soft delete)
  @Delete('comments/:commentId')
  async deleteComment(
    @Param('commentId') commentId: number,
    @CurrentUser() user: any,
  ) {
    return this.postsService.deleteComment(+commentId, user.userId);
  }

  // 게시글 삭제 (soft delete)
  @Delete(':id')
  async deletePost(@Param('id') postId: number, @CurrentUser() user: any) {
    return this.postsService.deletePost(+postId, user.userId);
  }
}
