import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  constructor(private readonly config: ConfigService) {}
  async sendPasswordReset(email: string, token: string): Promise<void> {
    const baseUrl =
      this.config.get<string>('APP_URL') || 'http://localhost:3000';
    const url = new URL('/auth/reset-password', baseUrl);
    url.searchParams.set('token', token);
    const user = this.config.get<string>('SMTP_USER');
    const transport = nodemailer.createTransport({
      host: this.config.get<string>('SMTP_HOST') || 'localhost',
      port: Number(this.config.get<string>('SMTP_PORT') || 1025),
      secure: this.config.get<string>('SMTP_SECURE') === 'true',
      ...(user
        ? {
            auth: {
              user,
              pass: this.config.get<string>('SMTP_PASSWORD') || '',
            },
          }
        : {}),
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 10000,
    });
    await transport.sendMail({
      from:
        this.config.get<string>('MAIL_FROM') ||
        'Üretim360 <noreply@uretim360.example>',
      to: email,
      subject: 'Üretim360 şifre yenileme',
      text: `Şifrenizi yenilemek için bağlantıyı açın:\n${url.toString()}\n\nBağlantı 15 dakika geçerlidir ve tek kullanımlıktır.\nSwagger ile denemek için kod:\n${token}\n\nBu isteği siz yapmadıysanız bu e-postayı yok sayabilirsiniz.`,
    });
  }
}
