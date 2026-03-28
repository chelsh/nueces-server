import {
  Controller,
  Post,
  Body,
  Get,
  Patch,
  Delete,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { RefreshDto } from './dto/refresh.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CurrentUser } from './decorators/current-user.decorator';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('enter')
  async enter() {
    return this.authService.enter();
  }

  @Post('refresh')
  async refresh(@Body() refreshDto: RefreshDto) {
    return this.authService.refresh(refreshDto.refreshToken);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getMe(@CurrentUser() user: any) {
    return this.authService.getMe(user.userId);
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  async updateMe(@CurrentUser() user: any, @Body() body: { username: string }) {
    return this.authService.updateUsername(user.userId, body.username);
  }

  @Delete('me')
  @UseGuards(JwtAuthGuard)
  async deleteAccount(@CurrentUser() user: any) {
    return this.authService.deleteAccount(user.userId);
  }

  @Post('send-verification-code')
  @UseGuards(JwtAuthGuard)
  async sendVerificationCode(
    @CurrentUser() user: any,
    @Body() body: { email: string },
  ) {
    return this.authService.sendVerificationCode(user.userId, body.email);
  }

  @Post('verify-email')
  @UseGuards(JwtAuthGuard)
  async verifyEmail(
    @CurrentUser() user: any,
    @Body() body: { email: string; code: string },
  ) {
    return this.authService.verifyEmail(user.userId, body.email, body.code);
  }

  @Post('send-email-code')
  async sendEmailCode(@Body() body: { email: string }) {
    return this.authService.sendEmailCode(body.email);
  }

  @Post('verify-and-login')
  async verifyAndLogin(@Body() body: { email: string; code: string }) {
    return this.authService.verifyAndLogin(body.email, body.code);
  }
}
