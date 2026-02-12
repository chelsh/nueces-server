import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { generateRandomUsername } from './utils/random-username.util';
import { AuthRepository } from './repositories/auth.repository';

@Injectable()
export class AuthService {
  constructor(
    private authRepository: AuthRepository,
    private jwtService: JwtService,
  ) {}

  async enter() {
    // 랜덤 유저 이름 생성 (중복 체크)
    let username: string;
    let isUnique = false;

    while (!isUnique) {
      username = generateRandomUsername();
      const existingUser = await this.authRepository.findUserByUsername(
        username,
      );
      if (!existingUser) {
        isUnique = true;
      }
    }

    // 유저 생성
    const user = await this.authRepository.createUser(username);

    // JWT 토큰 생성
    const tokens = await this.generateTokens(user.id, user.username);

    return {
      user: {
        id: user.id,
        username: user.username,
      },
      ...tokens,
    };
  }

  async refresh(refreshToken: string) {
    try {
      const payload = this.jwtService.verify(refreshToken, {
        secret: process.env.JWT_SECRET,
      });

      // 유저 확인
      const user = await this.authRepository.findUserById(payload.sub);

      if (!user) {
        throw new Error('User not found');
      }

      // 새로운 토큰 생성
      const tokens = await this.generateTokens(user.id, user.username);

      return {
        user: {
          id: user.id,
          username: user.username,
        },
        ...tokens,
      };
    } catch (error) {
      throw new Error('Invalid refresh token');
    }
  }

  async getMe(userId: number) {
    const user = await this.authRepository.findUserById(userId);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return {
      id: user.id,
      username: user.username,
      email: user.email,
    };
  }

  async updateUsername(userId: number, username: string) {
    // username 검증
    if (!username || username.length < 3 || username.length > 20) {
      throw new BadRequestException('Username must be between 3 and 20 characters');
    }

    // 중복 체크
    const existingUser = await this.authRepository.findUserByUsername(username);
    if (existingUser && existingUser.id !== userId) {
      throw new BadRequestException('Username already taken');
    }

    const updatedUser = await this.authRepository.updateUser(userId, { username });

    return {
      id: updatedUser.id,
      username: updatedUser.username,
    };
  }

  private async generateTokens(userId: number, username: string) {
    const payload = { sub: userId, username };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: process.env.JWT_SECRET,
        expiresIn: '15m', // accessToken 15분
      }),
      this.jwtService.signAsync(payload, {
        secret: process.env.JWT_SECRET,
        expiresIn: '7d', // refreshToken 7일
      }),
    ]);

    return {
      accessToken,
      refreshToken,
    };
  }
}
