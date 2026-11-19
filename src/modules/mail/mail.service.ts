import type { DailyReportResponseDto } from '../reports/dto/daily-report-response.dto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  constructor(private readonly config: ConfigService) {}
  // Şifre yenileme ve davet e-postaları aynı "şifre belirle" ekranını açar.
  private passwordUrl(token: string): string {
    const baseUrl =
      this.config.get<string>('APP_URL') || 'http://localhost:3000';
    const webUrl = this.config.get<string>('WEB_URL');
    const url = webUrl
      ? new URL('/', webUrl)
      : new URL('/auth/reset-password', baseUrl);
    if (webUrl) url.hash = `reset=${token}`;
    else url.searchParams.set('token', token);
    return url.toString();
  }
  async sendInvitation(
    email: string,
    name: string,
    companyName: string,
    token: string,
  ): Promise<void> {
    await this.send({
      to: email,
      subject: `Üretim360 hesabınız hazır — ${companyName}`,
      text: `Merhaba ${name},\n\n${companyName} için Üretim360 hesabınız oluşturuldu.\nŞifrenizi belirleyip giriş yapmak için bağlantıyı açın:\n${this.passwordUrl(token)}\n\nBağlantı 72 saat geçerlidir ve tek kullanımlıktır. Süresi dolarsa giriş ekranındaki "Şifremi unuttum" bağlantısını kullanabilirsiniz.\nGiriş e-postanız: ${email}`,
    });
  }
  async sendPasswordLink(
    email: string,
    name: string,
    companyName: string,
    token: string,
  ): Promise<void> {
    await this.send({
      to: email,
      subject: `Üretim360 şifre belirleme bağlantısı — ${companyName}`,
      text: `Merhaba ${name},\n\n${companyName} yöneticiniz Üretim360 hesabınız için şifre belirleme bağlantısı gönderdi.\nYeni şifrenizi belirlemek için bağlantıyı açın:\n${this.passwordUrl(token)}\n\nBağlantı 24 saat geçerlidir ve tek kullanımlıktır. Bu isteği beklemiyorsanız yöneticinize haber verin.\nGiriş e-postanız: ${email}`,
    });
  }
  async sendPasswordReset(email: string, token: string): Promise<void> {
    const url = this.passwordUrl(token);
    await this.send({
      to: email,
      subject: 'Üretim360 şifre yenileme',
      text: `Şifrenizi yenilemek için bağlantıyı açın:\n${url}\n\nBağlantı 15 dakika geçerlidir ve tek kullanımlıktır.\nSwagger ile denemek için kod:\n${token}\n\nBu isteği siz yapmadıysanız bu e-postayı yok sayabilirsiniz.`,
    });
  }
  async sendDailyReport(
    email: string,
    report: DailyReportResponseDto,
    jobId: number,
  ): Promise<void> {
    const warning =
      report.completionCoverage === 'partial'
        ? '\nUyarı: Son operasyon bilgisi eksik kayıtlar var; bitmiş ürün hesabı kısmi.\n'
        : '';
    await this.send({
      to: email,
      messageId: `<uretim360-daily-${jobId}@notifications.uretim360.local>`,
      subject: `Üretim360 günlük üretim özeti — ${report.date}`,
      text: `Üretim günü: ${report.date}\nİşlem adedi: ${report.operationQuantity}\nBildirilen bitmiş ürün adedi: ${report.finishedQuantity}\nKayıt sayısı: ${report.recordCount}\nBant: ${report.productionLineCount}\nİşçi: ${report.workerCount}\nOperasyon: ${report.operationCount}\nÜrün: ${report.productCount}\nSınıflandırılamayan kayıt: ${report.unclassifiedRecordCount}\nSınıflandırılamayan işlem adedi: ${report.unclassifiedOperationQuantity}\n${warning}\nBu özet ilk gönderim denemesinde hesaplanmıştır. Daha sonraki düzeltmeler için uygulamadaki güncel raporu inceleyin.`,
    });
  }
  private async send(message: {
    to: string;
    subject: string;
    text: string;
    messageId?: string;
  }): Promise<void> {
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
      ...message,
    });
  }
}
