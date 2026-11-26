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
  // Kullanıcının tıklayacağı site adresi (ör. https://uretim-360.com).
  private siteUrl(): string {
    const web = this.config.get<string>('WEB_URL');
    const app = this.config.get<string>('APP_URL') || 'http://localhost:3000';
    return new URL('/', web || app).toString().replace(/\/$/, '');
  }
  // Gönderen adresinin alan adı; Message-ID bu alan adıyla üretilir (spam filtreleri için).
  private senderDomain(): string {
    const from = this.config.get<string>('MAIL_FROM') || '';
    return /@([A-Za-z0-9.-]+)/.exec(from)?.[1] ?? 'uretim360.local';
  }
  // Tüm e-postaların sonuna eklenen kısa imza.
  private footer(): string {
    return `\n\n—\nÜretim360 · ${this.siteUrl()}\nBu e-posta otomatik olarak gönderilmiştir, lütfen yanıtlamayın.`;
  }
  // Bağlantı açılmazsa giriş ekranındaki "Yenileme kodum var" alanına yapıştırılacak kod.
  private codeHint(token: string): string {
    return `\nBağlantı açılmazsa giriş ekranında "Şifremi unuttum" → "Yenileme kodum var" yolunu izleyip şu kodu yapıştırabilirsiniz:\n${token}`;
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
      text: `Merhaba ${name},\n\n${companyName} için Üretim360 hesabınız oluşturuldu. Şifrenizi belirleyip giriş yapmak için bağlantıyı açın:\n${this.passwordUrl(token)}\n\nBağlantı 72 saat geçerlidir ve yalnızca bir kez kullanılabilir. Süresi dolarsa giriş ekranındaki "Şifremi unuttum" bağlantısıyla yeni bir bağlantı isteyebilirsiniz.\nGiriş e-postanız: ${email}${this.codeHint(token)}${this.footer()}`,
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
      text: `Merhaba ${name},\n\n${companyName} yöneticiniz Üretim360 hesabınız için şifre belirleme bağlantısı gönderdi. Yeni şifrenizi belirlemek için bağlantıyı açın:\n${this.passwordUrl(token)}\n\nBağlantı 24 saat geçerlidir ve yalnızca bir kez kullanılabilir. Bu isteği beklemiyorsanız yöneticinize haber verin.\nGiriş e-postanız: ${email}${this.codeHint(token)}${this.footer()}`,
    });
  }
  // Kayıt formunu dolduran kişiye: başvuru alındı.
  async sendSignupReceived(
    email: string,
    name: string,
    companyName: string,
  ): Promise<void> {
    await this.send({
      to: email,
      subject: 'Üretim360 başvurunuz alındı',
      text: `Merhaba ${name},\n\n${companyName} için Üretim360 başvurunuzu aldık. Başvurunuz incelendikten sonra size e-postayla haber vereceğiz; onaylanınca kayıt olurken belirlediğiniz e-posta ve şifreyle giriş yapabilirsiniz.\n\nGiriş e-postanız: ${email}${this.footer()}`,
    });
  }
  // Sistem yöneticilerine: yeni başvuru var.
  async sendSignupNotice(
    to: string,
    company: { name: string; phone: string | null },
    applicant: { name: string; email: string },
  ): Promise<void> {
    await this.send({
      to,
      subject: `Yeni Üretim360 başvurusu — ${company.name}`,
      text: `Yeni bir şirket kayıt oldu ve onayınızı bekliyor.\n\nŞirket: ${company.name}\nBaşvuran: ${applicant.name} <${applicant.email}>${company.phone ? `\nTelefon: ${company.phone}` : ''}\n\nOnaylamak veya reddetmek için: ${this.siteUrl()}/#/sirketler${this.footer()}`,
    });
  }
  async sendSignupApproved(
    email: string,
    name: string,
    companyName: string,
    trialEndsAt: Date,
  ): Promise<void> {
    const until = trialEndsAt.toLocaleDateString('tr-TR', {
      timeZone: 'Europe/Istanbul',
    });
    await this.send({
      to: email,
      subject: `Üretim360 hesabınız onaylandı — ${companyName}`,
      text: `Merhaba ${name},\n\n${companyName} için Üretim360 başvurunuz onaylandı. Kayıt olurken belirlediğiniz e-posta ve şifreyle giriş yapabilirsiniz:\n${this.siteUrl()}/#/giris\n\nÜcretsiz deneme süreniz ${until} tarihinde sona erer. İlk adım olarak Üretim Tanımları'ndan bant, işçi, operasyon, saat aralığı ve ürünleri ekleyin; ardından Hesap Yönetimi'nden çalışanlarınıza hesap açabilirsiniz.\n\nGiriş e-postanız: ${email}${this.footer()}`,
    });
  }
  async sendSignupRejected(
    email: string,
    name: string,
    companyName: string,
    reason?: string,
  ): Promise<void> {
    await this.send({
      to: email,
      subject: `Üretim360 başvurunuz hakkında — ${companyName}`,
      text: `Merhaba ${name},\n\n${companyName} için yaptığınız Üretim360 başvurusu şu an için onaylanamadı.${reason ? `\n\nAçıklama: ${reason}` : ''}\n\nSorularınız için ${this.siteUrl()} adresindeki iletişim bilgilerinden bize ulaşabilirsiniz.${this.footer()}`,
    });
  }
  async sendPasswordReset(email: string, token: string): Promise<void> {
    const url = this.passwordUrl(token);
    await this.send({
      to: email,
      subject: 'Üretim360 şifre yenileme',
      text: `Merhaba,\n\nÜretim360 hesabınız için şifre yenileme isteği aldık. Yeni şifrenizi belirlemek için bağlantıyı açın:\n${url}\n\nBağlantı 15 dakika geçerlidir ve yalnızca bir kez kullanılabilir.${this.codeHint(token)}\n\nBu isteği siz yapmadıysanız bu e-postayı yok sayabilirsiniz; şifreniz değişmez.${this.footer()}`,
    });
  }
  async sendDailyReport(
    email: string,
    report: DailyReportResponseDto,
    jobId: number,
  ): Promise<void> {
    const n = (value: number) => value.toLocaleString('tr-TR');
    const [year, month, day] = report.date.split('-');
    const date = year && month && day ? `${day}.${month}.${year}` : report.date;
    const warning =
      report.completionCoverage === 'partial'
        ? `\nNot: ${n(report.unclassifiedRecordCount)} kayıtta ürünün "bitmiş sayıldığı işlem" seçilmemiş; bitmiş ürün adedi eksik olabilir (${n(report.unclassifiedOperationQuantity)} işlem hesaba katılamadı).\n`
        : '';
    await this.send({
      to: email,
      messageId: `<uretim360-daily-${jobId}@${this.senderDomain()}>`,
      subject: `Üretim360 günlük üretim özeti — ${date}`,
      text: `${date} günü üretim özeti\n\nİşlem adedi: ${n(report.operationQuantity)}\nBitmiş ürün adedi: ${n(report.finishedQuantity)}\nKayıt sayısı: ${n(report.recordCount)}\nBant: ${n(report.productionLineCount)} · İşçi: ${n(report.workerCount)} · Operasyon: ${n(report.operationCount)} · Ürün: ${n(report.productCount)}\n${warning}\nBu özet gönderildiği andaki kayıtlara göre hazırlanmıştır. Sonradan yapılan düzeltmeler için uygulamadaki Raporlar sayfasına bakın: ${this.siteUrl()}/#/raporlar${this.footer()}`,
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
