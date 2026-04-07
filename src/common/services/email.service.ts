import { Injectable } from '@nestjs/common';
import { Resend } from 'resend';

@Injectable()
export class EmailService {
  private resend: Resend | null = null;

  constructor() {
    const apiKey = process.env.RESEND_API_KEY;

    if (apiKey) {
      this.resend = new Resend(apiKey);
    } else {
      console.warn(
        '⚠️ RESEND_API_KEY not found. Email sending will be disabled.',
      );
    }
  }

  async sendVerificationCode(email: string, code: string): Promise<void> {
    const fromEmail = process.env.EMAIL_FROM;

    if (!this.resend || !fromEmail) {
      console.log('📧 [DEV MODE] Verification code for', email, ':', code);
      return;
    }

    const { error } = await this.resend.emails.send({
      from: fromEmail,
      to: email,
      subject: 'JellyDrop - Email Verification Code',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #333;">Email Verification</h2>
          <p style="font-size: 16px; color: #666;">
            Your verification code for JellyDrop is:
          </p>
          <div style="background-color: #f5f5f5; padding: 20px; text-align: center; border-radius: 8px; margin: 20px 0;">
            <h1 style="color: #007AFF; font-size: 32px; letter-spacing: 8px; margin: 0;">
              ${code}
            </h1>
          </div>
          <p style="font-size: 14px; color: #999;">
            This code will expire in 5 minutes.
          </p>
          <p style="font-size: 14px; color: #999;">
            If you didn't request this code, please ignore this email.
          </p>
        </div>
      `,
    });

    if (error) {
      console.error('❌ Failed to send email:', error);
      throw new Error('Failed to send verification email');
    }

    console.log('✅ Verification email sent to:', email);
  }
}
