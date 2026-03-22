import { Module } from '@nestjs/common';
import { PostsController } from './posts.controller';
import { PostsService } from './posts.service';
import { PostsRepository } from './repositories/posts.repository';
import { CommentsRepository } from './repositories/comments.repository';

@Module({
  controllers: [PostsController],
  providers: [PostsService, PostsRepository, CommentsRepository],
})
export class PostsModule {}
