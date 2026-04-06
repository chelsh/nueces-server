import { Injectable } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class EmailService {
  private transporter: nodemailer.Transporter;

  constructor() {
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT) || 587;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    if (host && user && pass) {
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
        connectionTimeout: 5000,
        socketTimeout: 10000,
      });
    } else {
      console.warn(
        '⚠️ SMTP credentials not found. Email sending will be disabled.',
      );
    }
  }

  async sendVerificationCode(email: string, code: string): Promise<void> {
    const fromEmail = process.env.EMAIL_FROM;

    if (!this.transporter || !fromEmail) {
      console.log('📧 [DEV MODE] Verification code for', email, ':', code);
      console.log(
        '⚠️ Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and EMAIL_FROM in .env to send real emails',
      );
      return;
    }

    const mailOptions = {
      from: fromEmail,
      to: email,
      subject: 'JellyDrop - Email Verification Code',
      text: `Your verification code is: ${code}`,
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
    };

    try {
      await this.transporter.sendMail(mailOptions);
      console.log('✅ Verification email sent to:', email);
    } catch (error) {
      console.error('❌ Failed to send email:', error);
      throw new Error('Failed to send verification email');
    }
  }
}
