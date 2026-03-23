import {
  Controller,
  Post,
  Delete,
  Get,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Post(':id/block')
  async blockUser(@CurrentUser() user: any, @Param('id') blockedId: number) {
    return this.usersService.blockUser(user.userId, +blockedId);
  }

  @Delete(':id/block')
  async unblockUser(@CurrentUser() user: any, @Param('id') blockedId: number) {
    return this.usersService.unblockUser(user.userId, +blockedId);
  }

  @Get('blocked')
  async getBlockedUsers(@CurrentUser() user: any) {
    return this.usersService.getBlockedUsers(user.userId);
  }

  @Post(':id/report')
  async reportUser(
    @CurrentUser() user: any,
    @Param('id') reportedId: number,
    @Body() body: { reason: string },
  ) {
    return this.usersService.reportUser(user.userId, +reportedId, body.reason);
  }
}
