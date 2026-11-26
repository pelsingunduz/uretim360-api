import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';
import { MailService } from './mail.service';

// Gönderilen e-postaların metnini yakalar; gerçek SMTP bağlantısı kurulmaz.
function capture() {
  const sent: Array<{ subject: string; text: string; messageId?: string }> = [];
  jest.spyOn(nodemailer, 'createTransport').mockReturnValue({
    sendMail: async (message: {
      subject: string;
      text: string;
      messageId?: string;
    }) => {
      sent.push(message);
      return {};
    },
  } as unknown as ReturnType<typeof nodemailer.createTransport>);
  return sent;
}

const mail = new MailService(
  new ConfigService({
    MAIL_FROM: 'Üretim360 <noreply@uretim-360.com>',
    APP_URL: 'https://uretim-360.com',
    WEB_URL: 'https://uretim-360.com',
  }),
);
const token = 'a1'.repeat(32);

describe('MailService texts', () => {
  afterEach(() => jest.restoreAllMocks());

  it('password reset has the link, a fallback code and a footer, no developer hints', async () => {
    const sent = capture();
    await mail.sendPasswordReset('ali@example.com', token);
    const { subject, text } = sent[0];
    expect(subject).toBe('Üretim360 şifre yenileme');
    expect(text).toContain(`https://uretim-360.com/#reset=${token}`);
    expect(text).toContain('Yenileme kodum var');
    expect(text).toContain('15 dakika');
    expect(text).toContain('lütfen yanıtlamayın');
    expect(text).not.toMatch(/swagger/i);
  });

  it('invitation and admin password link share the same footer and code hint', async () => {
    const sent = capture();
    await mail.sendInvitation('ali@example.com', 'Ali', 'Örnek Atölye', token);
    await mail.sendPasswordLink(
      'ali@example.com',
      'Ali',
      'Örnek Atölye',
      token,
    );
    for (const { text } of sent) {
      expect(text).toContain('Merhaba Ali');
      expect(text).toContain(`#reset=${token}`);
      expect(text).toContain('Üretim360 · https://uretim-360.com');
      expect(text).not.toMatch(/swagger/i);
    }
    expect(sent[0].text).toContain('72 saat');
    expect(sent[1].text).toContain('24 saat');
  });

  it('daily report uses Turkish dates and numbers and a sender-domain Message-ID', async () => {
    const sent = capture();
    await mail.sendDailyReport(
      'ali@example.com',
      {
        date: '2026-11-26',
        operationQuantity: 12500,
        finishedQuantity: 3400,
        recordCount: 42,
        productionLineCount: 2,
        workerCount: 3,
        operationCount: 4,
        productCount: 2,
        unclassifiedRecordCount: 5,
        unclassifiedOperationQuantity: 750,
        completionCoverage: 'partial',
      } as never,
      7,
    );
    const { subject, text, messageId } = sent[0];
    expect(subject).toBe('Üretim360 günlük üretim özeti — 26.11.2026');
    expect(text).toContain('İşlem adedi: 12.500');
    expect(text).toContain('bitmiş sayıldığı işlem');
    expect(text).toContain('https://uretim-360.com/#/raporlar');
    expect(messageId).toBe('<uretim360-daily-7@uretim-360.com>');
  });
});
