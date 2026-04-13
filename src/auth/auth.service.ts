import {
  Injectable,
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { generateRandomUsername } from './utils/random-username.util';
import { AuthRepository } from './repositories/auth.repository';
import { EmailService } from '../common/services/email.service';

@Injectable()
export class AuthService {
  constructor(
    private authRepository: AuthRepository,
    private jwtService: JwtService,
    private emailService: EmailService,
  ) {}

  async enter() {
    // 랜덤 유저 이름 생성 (중복 체크)
    let username: string;
    let isUnique = false;

    while (!isUnique) {
      username = generateRandomUsername();
      const existingUser =
        await this.authRepository.findUserByUsername(username);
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
    // JWT 검증만 try-catch로 감싸서 토큰 오류만 401로 처리
    let payload: any;
    try {
      payload = this.jwtService.verify(refreshToken, {
        secret: process.env.JWT_SECRET,
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // DB 조회는 별도로 — 오류 시 500으로 전파 (401로 잡지 않음)
    const user = await this.authRepository.findUserById(payload.sub);

    if (!user || user.deletedAt) {
      throw new UnauthorizedException('User not found or deleted');
    }

    const tokens = await this.generateTokens(user.id, user.username);

    return {
      user: {
        id: user.id,
        username: user.username,
      },
      ...tokens,
    };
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
      emailVerified: user.emailVerified,
    };
  }

  async updateUsername(userId: number, username: string) {
    // username 검증
    if (!username || username.length < 3 || username.length > 20) {
      throw new BadRequestException(
        'Username must be between 3 and 20 characters',
      );
    }

    // 중복 체크
    const existingUser = await this.authRepository.findUserByUsername(username);
    if (existingUser && existingUser.id !== userId) {
      throw new BadRequestException('Username already taken');
    }

    const updatedUser = await this.authRepository.updateUser(userId, {
      username,
    });

    return {
      id: updatedUser.id,
      username: updatedUser.username,
    };
  }

  async sendVerificationCode(userId: number, email: string) {
    // Email 형식 검증
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      throw new BadRequestException('Invalid email format');
    }

    // 이메일 중복 체크 (다른 사용자가 사용 중인지)
    const existingUser = await this.authRepository.findUserByEmail(email);
    if (existingUser && existingUser.id !== userId) {
      throw new BadRequestException('Email already in use by another user');
    }

    // 6자리 랜덤 코드 생성
    const code = Math.floor(100000 + Math.random() * 900000).toString();

    // 만료 시간: 5분
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    // 코드 저장 (userId와 함께)
    await this.authRepository.createVerificationCode(
      email,
      code,
      expiresAt,
      userId,
    );

    // 이메일 전송
    await this.emailService.sendVerificationCode(email, code);

    return {
      message: 'Verification code sent successfully',
    };
  }

  async sendEmailCode(email: string) {
    // Email 형식 검증
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      throw new BadRequestException('Invalid email format');
    }

    // App Review bypass: 특정 이메일에는 고정 코드 사용 (이메일 전송 안 함)
    const reviewerEmail = process.env.APP_REVIEW_EMAIL?.trim();
    const reviewerCode = process.env.APP_REVIEW_CODE?.trim();
    if (reviewerEmail && reviewerCode && email === reviewerEmail) {
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1시간
      await this.authRepository.createVerificationCode(email, reviewerCode, expiresAt);
      return { message: 'Verification code sent successfully' };
    }

    // 6자리 랜덤 코드 생성
    const code = Math.floor(100000 + Math.random() * 900000).toString();

    // 만료 시간: 5분
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    // 코드 저장 (userId 없이)
    await this.authRepository.createVerificationCode(email, code, expiresAt);

    // 이메일 전송
    await this.emailService.sendVerificationCode(email, code);

    return {
      message: 'Verification code sent successfully',
    };
  }

  async verifyAndLogin(email: string, code: string) {
    // 코드 검증 (6자리 숫자)
    if (!/^\d{6}$/.test(code)) {
      throw new BadRequestException('Invalid verification code format');
    }

    // 코드 조회 (이메일만으로)
    const verificationCode = await this.authRepository.findVerificationCode(
      email,
      code,
    );

    if (!verificationCode) {
      throw new BadRequestException('Invalid or expired verification code');
    }

    // 이메일로 사용자 찾기
    let user = await this.authRepository.findUserByEmail(email);

    if (!user) {
      // 계정이 없으면 새로 생성
      let username: string;
      let isUnique = false;

      while (!isUnique) {
        username = generateRandomUsername();
        const existingUser =
          await this.authRepository.findUserByUsername(username);
        if (!existingUser) {
          isUnique = true;
        }
      }

      // 이메일 연동된 계정 생성
      user = await this.authRepository.createUser(username);
      await this.authRepository.updateUser(user.id, {
        email,
        emailVerified: true,
      });

      // 최신 정보 다시 가져오기
      user = await this.authRepository.findUserById(user.id);
    }

    // 사용된 코드 삭제
    await this.authRepository.deleteVerificationCode(verificationCode.id);

    // JWT 토큰 생성
    const tokens = await this.generateTokens(user.id, user.username);

    return {
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        emailVerified: user.emailVerified,
      },
      ...tokens,
    };
  }

  async verifyEmail(userId: number, email: string, code: string) {
    // 코드 검증 (6자리 숫자)
    if (!/^\d{6}$/.test(code)) {
      throw new BadRequestException('Invalid verification code format');
    }

    // 코드 조회 (userId로 검증)
    const verificationCode =
      await this.authRepository.findVerificationCodeByUserId(
        userId,
        email,
        code,
      );

    if (!verificationCode) {
      throw new BadRequestException('Invalid or expired verification code');
    }

    // 유저 이메일 업데이트 및 인증 완료
    await this.authRepository.updateUser(userId, {
      email,
      emailVerified: true,
    });

    // 사용된 코드 삭제
    await this.authRepository.deleteVerificationCode(verificationCode.id);

    return {
      message: 'Email verified successfully',
      emailVerified: true,
    };
  }

  async deleteAccount(userId: number) {
    const user = await this.authRepository.findUserById(userId);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    await this.authRepository.softDeleteUser(userId);

    return { message: 'Account deleted successfully' };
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
